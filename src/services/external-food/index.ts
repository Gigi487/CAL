import { ENV } from '@/constants/env';
import type { Repositories } from '@/database/repositories';
import type { Food } from '@/types/domain';
import { isOnline } from '@/services/network';
import { AppError, logError } from '@/utils/errors';
import { normalizeSearch } from '@/utils/text';
import { fetchOffProduct, mapOffProduct, searchOff, type OffProduct } from './openfoodfacts';
import type { ExternalFoodCandidate } from './types';
import { searchUsda } from './usda';

const PRODUCT_TTL = 14 * 86_400_000;
const NOT_FOUND_TTL = 2 * 86_400_000;
const SEARCH_TTL = 86_400_000;

const inflight = new Map<string, Promise<unknown>>();
/** Collapses identical concurrent requests (e.g. the camera reporting the same code twice). */
function dedupe<T>(key: string, fn: () => Promise<T>): Promise<T> {
  const existing = inflight.get(key) as Promise<T> | undefined;
  if (existing) return existing;
  const p = fn().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

// ------------------------------------------------------------------ barcode

/** EAN-13 / EAN-8 / UPC-A / UPC-E check digit validation. */
export function isValidBarcode(code: string): boolean {
  if (!/^\d+$/.test(code)) return false;
  if (code.length === 6 || code.length === 7) return true; // UPC-E without reliable check digit
  if (![8, 12, 13, 14].includes(code.length)) return false;
  const digits = code.split('').map(Number);
  const check = digits.pop() as number;
  const sum = digits
    .reverse()
    .reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

/** UPC-A is EAN-13 with a leading zero: store one canonical form. */
export const normalizeBarcode = (code: string): string => {
  const digits = code.replace(/\D/g, '');
  return digits.length === 12 ? `0${digits}` : digits;
};

export type BarcodeLookup =
  | { status: 'found'; food: Food; origin: 'local' | 'openfoodfacts' }
  | { status: 'not_found'; barcode: string; offline: boolean };

/**
 * 1. local database  2. Open Food Facts (cached, stale copy offline)  3. not found.
 * Found products are saved locally so they work offline next time.
 */
export async function lookupBarcode(repos: Repositories, raw: string, lang: 'it' | 'en', signal?: AbortSignal): Promise<BarcodeLookup> {
  const barcode = normalizeBarcode(raw);
  const local = repos.foods.findByBarcode(barcode) ?? (barcode !== raw ? repos.foods.findByBarcode(raw) : null);
  if (local) return { status: 'found', food: local, origin: 'local' };

  if (!ENV.offEnabled) return { status: 'not_found', barcode, offline: false };
  const cacheKey = `off:product:${barcode}`;
  const cached = repos.cache.get<OffProduct | { missing: true }>(cacheKey);
  let product: OffProduct | null = null;
  if (cached && !('missing' in cached)) product = cached;
  else if (!cached) {
    if (!(await isOnline())) {
      const stale = repos.cache.getStale<OffProduct | { missing: true }>(cacheKey);
      if (stale && !('missing' in stale.value)) product = stale.value;
      else return { status: 'not_found', barcode, offline: true };
    } else {
      try {
        product = await dedupe(cacheKey, () => fetchOffProduct(barcode, signal));
        repos.cache.set(cacheKey, 'openfoodfacts', product ?? { missing: true }, product ? PRODUCT_TTL : NOT_FOUND_TTL);
      } catch (e) {
        logError('off:product', e);
        const stale = repos.cache.getStale<OffProduct>(cacheKey);
        if (stale) product = stale.value;
        else if (e instanceof AppError && e.code === 'offline') return { status: 'not_found', barcode, offline: true };
        else throw e;
      }
    }
  }
  const candidate = product ? mapOffProduct(product, lang) : null;
  if (!candidate) return { status: 'not_found', barcode, offline: false };
  const id = repos.foods.upsertExternal({ ...candidate.input, barcodes: [barcode] });
  const food = repos.foods.getById(id);
  return food ? { status: 'found', food, origin: 'openfoodfacts' } : { status: 'not_found', barcode, offline: false };
}

// ------------------------------------------------------------------ online search

export interface OnlineSearchResult {
  candidates: ExternalFoodCandidate[];
  errors: ('openfoodfacts' | 'usda')[];
  offline: boolean;
}

/** Searches Open Food Facts and USDA, removing duplicates of each other and of local foods. */
export async function searchOnline(repos: Repositories, query: string, lang: 'it' | 'en', signal?: AbortSignal): Promise<OnlineSearchResult> {
  const q = query.trim();
  if (q.length < 3) return { candidates: [], errors: [], offline: false };
  const cacheKey = `search:${lang}:${normalizeSearch(q)}`;
  const cached = repos.cache.get<ExternalFoodCandidate[]>(cacheKey);
  if (cached) return { candidates: cached, errors: [], offline: false };
  if (!(await isOnline())) {
    const stale = repos.cache.getStale<ExternalFoodCandidate[]>(cacheKey);
    return { candidates: stale?.value ?? [], errors: [], offline: true };
  }

  const errors: OnlineSearchResult['errors'] = [];
  const [off, usda] = await Promise.all([
    ENV.offEnabled
      ? dedupe(`off:${cacheKey}`, () => searchOff(q, signal))
          .then((list) => list.map((p) => mapOffProduct(p, lang)).filter((c): c is ExternalFoodCandidate => c != null))
          .catch((e) => {
            logError('off:search', e);
            errors.push('openfoodfacts');
            return [] as ExternalFoodCandidate[];
          })
      : Promise.resolve([] as ExternalFoodCandidate[]),
    searchUsda(q, signal).catch((e) => {
      logError('usda:search', e);
      errors.push('usda');
      return [] as ExternalFoodCandidate[];
    }),
  ]);

  const seen = new Set<string>();
  const out: ExternalFoodCandidate[] = [];
  for (const c of [...off, ...usda]) {
    const sig = `${normalizeSearch(c.name)}|${normalizeSearch(c.brand ?? '')}`;
    if (seen.has(sig) || seen.has(c.key)) continue;
    if (repos.foods.findBySourceRef(c.source, c.sourceRef)) continue;
    seen.add(sig);
    seen.add(c.key);
    out.push(c);
  }
  if (errors.length < 2) repos.cache.set(cacheKey, 'search', out, SEARCH_TTL);
  return { candidates: out, errors, offline: false };
}

/** Saves a picked online result locally and returns its id. */
export function saveCandidate(repos: Repositories, c: ExternalFoodCandidate): string {
  return repos.foods.upsertExternal(c.input);
}

export type { ExternalFoodCandidate };
