import { normalizeSearch } from '@/utils/text';

/**
 * Deterministic ingredient analysis (works offline): main ingredients, the 14 EU
 * allergens (Reg. 1169/2011 Annex II) and E-number additives. Factual only: no scores,
 * no health judgements.
 */

export const EU_ALLERGENS = [
  'gluten',
  'crustaceans',
  'eggs',
  'fish',
  'peanuts',
  'soy',
  'milk',
  'nuts',
  'celery',
  'mustard',
  'sesame',
  'sulphites',
  'lupin',
  'molluscs',
] as const;
export type EuAllergen = (typeof EU_ALLERGENS)[number];

const ALLERGEN_WORDS: Record<EuAllergen, RegExp> = {
  gluten: /\b(glutin\w*|frumento|grano|farro|kamut|orzo|segale|avena|spelt|wheat|barley|rye|oats?|malto d'orzo|semola)\b/,
  crustaceans: /\b(crostace\w*|gamber\w*|scampi|aragost\w*|granchi\w*|crustacean\w*|shrimp|prawn|crab|lobster)\b/,
  eggs: /\b(uov[ao]\w*|tuorlo|albume|egg\w*)\b/,
  fish: /\b(pesce|acciug\w*|alici|tonno|salmone|merluzzo|fish|anchov\w*|tuna|salmon|cod)\b/,
  peanuts: /\b(arachid\w*|peanut\w*)\b/,
  soy: /\b(soia|soy\w*|soja)\b/,
  milk: /\b(latte|lattosio|burro|panna|siero di latte|formagg\w*|caseina|caseinat\w*|yogurt|milk|lactose|butter|cream|whey|cheese)\b/,
  nuts: /\b(mandorl\w*|nocciol\w*|noci\b|anacardi\w*|pistacchi\w*|noci pecan|noci del brasile|macadamia|almond\w*|hazelnut\w*|walnut\w*|cashew\w*|pistachio\w*|pecan\w*)\b/,
  celery: /\b(sedano|celery|celeriac)\b/,
  mustard: /\b(senape|mustard)\b/,
  sesame: /\b(sesamo|sesame|tahin\w*)\b/,
  sulphites: /\b(solfit\w*|anidride solforosa|metabisolfito|sulphite\w*|sulfite\w*|sulphur dioxide|e22[0-8])\b/,
  lupin: /\b(lupin\w*)\b/,
  molluscs: /\b(mollusch\w*|cozz\w*|vongol\w*|calamar\w*|polp\w*|seppi\w*|mollusc\w*|mussel\w*|squid|octopus)\b/,
};

/** Common additives by E-number: Italian name. */
export const ADDITIVE_NAMES: Record<string, string> = {
  E100: 'curcumina',
  E101: 'riboflavina',
  E120: 'acido carminico',
  E150A: 'caramello semplice',
  E150D: 'caramello solfito-ammoniacale',
  E160A: 'caroteni',
  E160C: 'estratto di paprica',
  E162: 'rosso di barbabietola',
  E170: 'carbonato di calcio',
  E200: 'acido sorbico',
  E202: 'sorbato di potassio',
  E211: 'benzoato di sodio',
  E220: 'anidride solforosa',
  E250: 'nitrito di sodio',
  E252: 'nitrato di potassio',
  E260: 'acido acetico',
  E270: 'acido lattico',
  E281: 'propionato di sodio',
  E282: 'propionato di calcio',
  E290: 'anidride carbonica',
  E296: 'acido malico',
  E300: 'acido ascorbico',
  E301: 'ascorbato di sodio',
  E306: 'estratto ricco di tocoferoli',
  E307: 'alfa-tocoferolo',
  E322: 'lecitine',
  E330: 'acido citrico',
  E331: 'citrati di sodio',
  E332: 'citrati di potassio',
  E333: 'citrati di calcio',
  E338: 'acido fosforico',
  E339: 'fosfati di sodio',
  E341: 'fosfati di calcio',
  E392: 'estratto di rosmarino',
  E401: 'alginato di sodio',
  E407: 'carragenina',
  E410: 'farina di semi di carrube',
  E412: 'gomma di guar',
  E414: 'gomma arabica',
  E415: 'gomma di xantano',
  E420: 'sorbitolo',
  E422: 'glicerolo',
  E440: 'pectine',
  E450: 'difosfati',
  E451: 'trifosfati',
  E452: 'polifosfati',
  E460: 'cellulosa',
  E466: 'carbossimetilcellulosa',
  E471: 'mono- e digliceridi degli acidi grassi',
  E472E: 'esteri mono- e diacetiltartarici',
  E481: 'stearoil-2-lattilato di sodio',
  E500: 'carbonati di sodio',
  E501: 'carbonati di potassio',
  E503: 'carbonati di ammonio',
  E509: 'cloruro di calcio',
  E621: 'glutammato monosodico',
  E627: 'guanilato disodico',
  E631: 'inosinato disodico',
  E900: 'dimetilpolisilossano',
  E901: 'cera d\'api',
  E903: 'cera carnauba',
  E950: 'acesulfame K',
  E951: 'aspartame',
  E955: 'sucralosio',
  E960: 'glicosidi steviolici',
  E965: 'maltitolo',
  E967: 'xilitolo',
};

export interface IngredientAnalysis {
  mainIngredients: { name: string; percent: number | null }[];
  allergens: EuAllergen[];
  mayContain: EuAllergen[];
  additives: { code: string; name: string | null }[];
}

/** Splits on top-level commas, keeping "(…)" sub-ingredient groups intact. */
export function splitIngredients(text: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  for (const ch of text) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    if ((ch === ',' || ch === ';') && depth === 0) {
      if (cur.trim()) out.push(cur.trim());
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim().replace(/\.$/, ''));
  return out;
}

export function analyzeIngredients(text: string | null | undefined): IngredientAnalysis {
  if (!text?.trim()) return { mainIngredients: [], allergens: [], mayContain: [], additives: [] };
  const lower = text.toLowerCase();
  const traceIdx = lower.search(/pu[oò] contenere|may contain|tracce di|traces of|peut contenir/);
  const body = traceIdx >= 0 ? text.slice(0, traceIdx) : text;
  const traces = traceIdx >= 0 ? text.slice(traceIdx) : '';
  const bodyNorm = ` ${normalizeSearch(body)} `;
  const tracesNorm = ` ${normalizeSearch(traces)} `;

  const allergens = EU_ALLERGENS.filter((a) => ALLERGEN_WORDS[a].test(bodyNorm));
  const mayContain = EU_ALLERGENS.filter((a) => !allergens.includes(a) && ALLERGEN_WORDS[a].test(tracesNorm));

  const codes = new Set<string>();
  for (const m of body.toUpperCase().matchAll(/\bE\s?-?(\d{3,4}[A-Z]?)\b/g)) codes.add(`E${m[1]}`);
  const additives = [...codes].map((code) => ({ code, name: ADDITIVE_NAMES[code] ?? ADDITIVE_NAMES[code.replace(/[A-Z]$/, '')] ?? null }));

  const mainIngredients = splitIngredients(body.replace(/^\s*(ingredienti|ingredients)\s*:\s*/i, ''))
    .slice(0, 6)
    .map((raw) => {
      const pct = /(\d+(?:[.,]\d+)?)\s*%/.exec(raw);
      const name = raw.replace(/\(.*?\)/g, '').replace(/\d+(?:[.,]\d+)?\s*%/, '').replace(/\s+/g, ' ').trim();
      return { name: name.charAt(0).toUpperCase() + name.slice(1).toLowerCase(), percent: pct ? Number(pct[1].replace(',', '.')) : null };
    })
    .filter((i) => i.name.length > 1);

  return { mainIngredients, allergens, mayContain, additives };
}
