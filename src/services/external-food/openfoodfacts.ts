import { APP_USER_AGENT } from '@/constants/env';
import type { FoodCategory, NutrientValues, ValueSources } from '@/types/domain';
import { completeNutrients } from '@/services/nutrition/calc';
import { fetchWithTimeout, RateLimiter, withRetry } from '@/services/network';
import { AppError } from '@/utils/errors';
import type { ExternalFoodCandidate } from './types';

/**
 * Open Food Facts (https://openfoodfacts.github.io/openfoodfacts-server/api/).
 * Limits: 100 product reads/min, 10 searches/min per client. Buckets stay below them.
 */
const BASE = 'https://world.openfoodfacts.org';
const productLimiter = new RateLimiter(20, 90);
const searchLimiter = new RateLimiter(4, 9);

const FIELDS = [
  'code',
  'product_name',
  'product_name_it',
  'product_name_en',
  'generic_name',
  'brands',
  'quantity',
  'product_quantity',
  'product_quantity_unit',
  'serving_size',
  'serving_quantity',
  'serving_quantity_unit',
  'nutriments',
  'nutrition_data_per',
  'ingredients_text',
  'ingredients_text_it',
  'allergens_tags',
  'traces_tags',
  'additives_tags',
  'categories_tags',
  'image_front_small_url',
].join(',');

export interface OffProduct {
  code?: string;
  product_name?: string;
  product_name_it?: string;
  product_name_en?: string;
  generic_name?: string;
  brands?: string;
  quantity?: string;
  product_quantity?: number | string;
  product_quantity_unit?: string;
  serving_size?: string;
  serving_quantity?: number | string;
  serving_quantity_unit?: string;
  nutriments?: Record<string, number | string | undefined>;
  ingredients_text?: string;
  ingredients_text_it?: string;
  allergens_tags?: string[];
  traces_tags?: string[];
  additives_tags?: string[];
  categories_tags?: string[];
  image_front_small_url?: string;
}

const headers = { 'User-Agent': APP_USER_AGENT, Accept: 'application/json' };

const n = (v: unknown): number | null => {
  const x = typeof v === 'string' ? Number(v.replace(',', '.')) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(x) ? x : null;
};

const CATEGORY_RULES: [RegExp, FoodCategory][] = [
  [/beverage|drink|bevand|juice|succ|water|soda|coffee|tea|beer|wine/, 'beverages'],
  [/cheese|formagg/, 'cheese'],
  [/dairy|milk|yogurt|latt/, 'dairy'],
  [/pasta/, 'pasta'],
  [/bread|pane|cracker|rusk|biscott.*salat/, 'bread'],
  [/cereal|rice|riso|oat|grain/, 'cereals'],
  [/meat|carne|ham|prosciutt|salam|sausage/, 'meat'],
  [/fish|seafood|pesce|tuna|tonno|salmon/, 'fish'],
  [/legume|bean|chickpea|lentil|fagiol|ceci/, 'legumes'],
  [/fruit|frutt/, 'fruit'],
  [/vegetable|verdur/, 'vegetables'],
  [/chocolate|candy|confection|biscuit|cookie|cake|dessert|sweet|dolc|ice-cream/, 'sweets'],
  [/snack|chips|crisps|nuts/, 'snacks'],
  [/sauce|condiment|oil|olio|spread|jam|honey|vinegar/, 'condiments'],
  [/meal|prepared|ready|pizza|piatti/, 'ready_meals'],
];

export function categoryFromTags(tags: string[] = []): FoodCategory {
  const joined = tags.join(' ').toLowerCase();
  for (const [re, cat] of CATEGORY_RULES) if (re.test(joined)) return cat;
  return 'other';
}

const stripTag = (t: string) => t.replace(/^[a-z]{2}:/, '').replace(/-/g, ' ');

/** Maps an OFF product to a local food input. Returns null when it has no usable nutrition. */
export function mapOffProduct(p: OffProduct, lang: 'it' | 'en'): ExternalFoodCandidate | null {
  const code = p.code?.trim();
  const name = (lang === 'it' ? p.product_name_it : p.product_name_en) || p.product_name || p.generic_name;
  if (!code || !name) return null;
  const nut = p.nutriments ?? {};
  const kcal = n(nut['energy-kcal_100g']);
  const kj = n(nut['energy-kj_100g']) ?? n(nut['energy_100g']);
  const sodiumG = n(nut['sodium_100g']);
  const cholesterolG = n(nut['cholesterol_100g']);
  const declared: NutrientValues = {
    energyKcal: kcal,
    energyKj: kj,
    protein: n(nut['proteins_100g']),
    carbs: n(nut['carbohydrates_100g']),
    sugars: n(nut['sugars_100g']),
    fat: n(nut['fat_100g']),
    saturatedFat: n(nut['saturated-fat_100g']),
    fiber: n(nut['fiber_100g']),
    salt: n(nut['salt_100g']),
    sodium: sodiumG != null ? sodiumG * 1000 : null,
    cholesterol: cholesterolG != null ? cholesterolG * 1000 : null,
  };
  const sources: ValueSources = {};
  for (const [k, v] of Object.entries(declared)) if (v != null) sources[k as keyof NutrientValues] = 'database';
  const { values, sources: completedSources } = completeNutrients(declared, sources);
  if (values.energyKcal == null && values.protein == null && values.carbs == null && values.fat == null) return null;

  const unit = (p.product_quantity_unit ?? '').toLowerCase();
  const isLiquid = unit === 'ml' || /\b\d+([.,]\d+)?\s*(ml|cl|l)\b/i.test(p.quantity ?? '');
  const servingQty = n(p.serving_quantity);
  const packageQty = n(p.product_quantity);
  const brand = p.brands?.split(',')[0]?.trim() || null;
  const ingredients = (lang === 'it' ? p.ingredients_text_it : null) || p.ingredients_text || null;

  return {
    key: `off:${code}`,
    source: 'openfoodfacts',
    sourceRef: code,
    name: name.trim(),
    brand,
    imageUrl: p.image_front_small_url ?? null,
    energyKcal: values.energyKcal ?? null,
    protein: values.protein ?? null,
    carbs: values.carbs ?? null,
    fat: values.fat ?? null,
    basis: isLiquid ? '100ml' : '100g',
    input: {
      name: name.trim(),
      brand,
      category: categoryFromTags(p.categories_tags),
      basis: isLiquid ? '100ml' : '100g',
      nutrients: values,
      valueSources: completedSources,
      servingSize: servingQty && servingQty > 0 ? servingQty : null,
      servingUnit: servingQty ? (isLiquid ? 'ml' : 'g') : null,
      servingLabel: p.serving_size?.trim() || null,
      packageSize: packageQty && packageQty > 0 ? packageQty : null,
      density: isLiquid ? 1 : null,
      ingredientsText: ingredients,
      allergens: (p.allergens_tags ?? []).map(stripTag),
      additives: (p.additives_tags ?? []).map((t) => stripTag(t).toUpperCase()),
      imageUri: p.image_front_small_url ?? null,
      source: 'openfoodfacts',
      sourceRef: code,
      isVerified: false,
      isEstimated: false,
      barcodes: [code],
    },
  };
}

export async function fetchOffProduct(barcode: string, signal?: AbortSignal): Promise<OffProduct | null> {
  await productLimiter.take();
  return withRetry(async () => {
    const res = await fetchWithTimeout(`${BASE}/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${FIELDS}`, {
      headers,
      timeoutMs: 12000,
      signal,
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new AppError('provider_unavailable', `OFF HTTP ${res.status}`);
    const json = (await res.json()) as { status?: number; product?: OffProduct };
    return json.status === 1 && json.product ? json.product : null;
  });
}

export async function searchOff(query: string, signal?: AbortSignal): Promise<OffProduct[]> {
  await searchLimiter.take();
  const url =
    `${BASE}/cgi/search.pl?search_terms=${encodeURIComponent(query)}` +
    `&search_simple=1&action=process&json=1&page_size=20&sort_by=unique_scans_n&fields=${FIELDS}`;
  const res = await fetchWithTimeout(url, { headers, timeoutMs: 15000, signal });
  if (!res.ok) throw new AppError('provider_unavailable', `OFF HTTP ${res.status}`);
  const json = (await res.json()) as { products?: OffProduct[] };
  return json.products ?? [];
}
