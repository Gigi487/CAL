/** Lower-case, strips accents and punctuation: the form stored in foods.search_text. */
export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9%]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

export function buildSearchText(...parts: (string | null | undefined)[]): string {
  return normalizeSearch(parts.filter(Boolean).join(' '));
}

/** Simple token similarity in 0..1 (shared tokens over the longer token set). */
export function tokenSimilarity(a: string, b: string): number {
  const ta = new Set(normalizeSearch(a).split(' ').filter((t) => t.length > 1));
  const tb = new Set(normalizeSearch(b).split(' ').filter((t) => t.length > 1));
  if (ta.size === 0 || tb.size === 0) return 0;
  let shared = 0;
  for (const t of ta) {
    if (tb.has(t)) shared++;
    else if ([...tb].some((u) => u.startsWith(t) || t.startsWith(u))) shared += 0.6;
  }
  return shared / Math.max(ta.size, tb.size);
}

export const capitalize = (s: string): string => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);

/** Parses user-typed numbers in Italian or English notation ("1.250,5", "1,250.5", "12,5"). */
export function parseLocaleNumber(input: string): number | null {
  const raw = input.trim().replace(/\s/g, '');
  if (!raw) return null;
  let s = raw;
  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) s = s.replace(/\./g, '').replace(',', '.');
    else s = s.replace(/,/g, '');
  } else if (lastComma > -1) {
    s = s.replace(',', '.');
  }
  if (!/^-?\d*\.?\d+$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}
