import type { FoodCategory } from '@/types/domain';
import type { ParsedMeal, UnitKey, VagueKey } from './types';

/**
 * Italian word tables for "Scrivi cosa hai mangiato". All words are folded (lower case,
 * no accents, no apostrophes). Values are household averages, always applied to the
 * food the word refers to: a food's own serving, piece or learned rule wins over them.
 */

// ------------------------------------------------------------------ numbers

const DIGITS: Record<string, number> = {
  uno: 1, un: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, sei: 6, sette: 7, otto: 8, nove: 9,
};
const TEENS: Record<string, number> = {
  dieci: 10, undici: 11, dodici: 12, tredici: 13, quattordici: 14, quindici: 15, sedici: 16,
  diciassette: 17, diciotto: 18, diciannove: 19,
};
const TENS: Record<string, number> = {
  venti: 20, trenta: 30, quaranta: 40, cinquanta: 50, sessanta: 60, settanta: 70, ottanta: 80, novanta: 90,
};

function below100(w: string): number | null {
  if (w in DIGITS) return DIGITS[w]!;
  if (w in TEENS) return TEENS[w]!;
  if (w in TENS) return TENS[w]!;
  for (const [t, v] of Object.entries(TENS)) {
    // ventitre, trentadue; elided before uno/otto: ventuno, trentotto.
    for (const prefix of [t, t.slice(0, -1)]) {
      if (w.startsWith(prefix)) {
        const rest = w.slice(prefix.length);
        if (rest in DIGITS && rest !== 'un' && rest !== 'una') return v + DIGITS[rest]!;
      }
    }
  }
  return null;
}

/** "tre" → 3, "centocinquanta" → 150, "duecentocinquanta" → 250, "mezzo" → 0.5. */
export function numberWord(w: string): number | null {
  if (w === 'mezzo' || w === 'mezza') return 0.5;
  if (w === 'mille') return 1000;
  const simple = below100(w);
  if (simple != null) return simple;
  const m = /^(.*?)cento(.*)$/.exec(w);
  if (m) {
    const hundreds = m[1] ? below100(m[1]) : 1;
    const rest = m[2] ? below100(m[2]) : 0;
    if (hundreds != null && hundreds < 10 && rest != null) return hundreds * 100 + rest;
  }
  return null;
}

/** Multi-word counts. Matched before single number words. */
export const COUNT_PHRASES: { words: string[]; value: number }[] = [
  { words: ['un', 'paio'], value: 2 },
  { words: ['una', 'decina'], value: 10 },
  { words: ['una', 'dozzina'], value: 12 },
  { words: ['un', 'terzo'], value: 1 / 3 },
  { words: ['tre', 'quarti'], value: 0.75 },
  { words: ['un', 'quarto'], value: 0.25 },
  { words: ['un', 'mezzo'], value: 0.5 },
];

// ------------------------------------------------------------------ vague words

export const VAGUE_PHRASES: { words: string[]; value: VagueKey }[] = [
  { words: ['un', 'pochino'], value: 'pochino' },
  { words: ['un', 'pochettino'], value: 'pochino' },
  { words: ['un', 'pochetto'], value: 'pochino' },
  { words: ['un', 'po'], value: 'poco' },
  { words: ['un', 'poco'], value: 'poco' },
  { words: ['un', 'sacco'], value: 'tanto' },
  { words: ['un', 'mucchio'], value: 'tanto' },
  { words: ['una', 'montagna'], value: 'tanto' },
  { words: ['un', 'filo'], value: 'qb' },
  { words: ['un', 'filino'], value: 'qb' },
  { words: ['un', 'velo'], value: 'qb' },
  { words: ['un', 'goccio'], value: 'goccio' },
  { words: ['un', 'goccino'], value: 'goccio' },
  { words: ['un', 'goccetto'], value: 'goccio' },
  { words: ['una', 'goccia'], value: 'goccio' },
  { words: ['qualche', 'goccia'], value: 'goccio' },
  { words: ['un', 'pizzico'], value: 'pizzico' },
  { words: ['una', 'spolverata'], value: 'spolverata' },
  { words: ['una', 'spolveratina'], value: 'spolverata' },
  { words: ['un', 'assaggio'], value: 'assaggio' },
  { words: ['un', 'assaggino'], value: 'assaggio' },
  ...['pochino', 'pochissimo', 'pochissima', 'pochissimi', 'pochissime'].map((w) => ({ words: [w], value: 'pochino' as const })),
  ...['po', 'poco', 'poca', 'pochi', 'poche'].map((w) => ({ words: [w], value: 'poco' as const })),
  ...['qualche', 'alcuni', 'alcune'].map((w) => ({ words: [w], value: 'qualche' as const })),
  ...['tanto', 'tanta', 'tanti', 'tante', 'molto', 'molta', 'molti', 'molte', 'parecchio', 'parecchia', 'parecchi', 'parecchie'].map(
    (w) => ({ words: [w], value: 'tanto' as const }),
  ),
  ...['abbastanza', 'normale'].map((w) => ({ words: [w], value: 'normale' as const })),
  { words: ['qb'], value: 'qb' },
];

/** Share of the food's usual portion for each vague word (spec, step 4). */
export const VAGUE_SHARE: Record<VagueKey, number> = {
  pochino: 0.3,
  poco: 0.5,
  qualche: 0.5,
  normale: 1,
  tanto: 1.5,
  assaggio: 0.25,
  qb: 0.5,
  pizzico: 0,
  spolverata: 0,
  goccio: 0,
};

// ------------------------------------------------------------------ sizes

export const SIZE_WORDS: Record<string, number> = {
  piccolo: 0.7, piccola: 0.7, piccoli: 0.7, piccole: 0.7, piccolino: 0.6, piccolina: 0.6,
  medio: 1, media: 1, medi: 1, medie: 1, normale: 1, normali: 1,
  grande: 1.4, grandi: 1.4, grosso: 1.4, grossa: 1.4, grossi: 1.4, grosse: 1.4,
  abbondante: 1.5, abbondanti: 1.5, bel: 1.3, bello: 1.3, bella: 1.3, bei: 1.3, belle: 1.3,
  mini: 0.5, maxi: 1.5, enorme: 2, enormi: 2,
  scarso: 0.8, scarsa: 0.8, scarsi: 0.8, scarse: 0.8, colmo: 1.3, colma: 1.3, raso: 1, rasa: 1, pieno: 1.2, piena: 1.2,
};

/** Size words that only make sense before a unit or a food ("un bel piatto"). */
export const SIZE_BEFORE_ONLY = new Set(['bel', 'bello', 'bella', 'bei', 'belle']);

/** Beer is served by size: piccola 0,2 l, media 0,4 l, grande 0,5 l. */
export const BEER_SIZES: Record<string, number> = {
  piccola: 200, piccole: 200, piccolo: 200, media: 400, medie: 400, medio: 400, grande: 500, grandi: 500,
};

// ------------------------------------------------------------------ units

export interface UnitDef {
  key: UnitKey;
  words: string[];
  /** Exact measures (g, ml...): never an estimate. */
  explicit?: boolean;
  /** Abbreviations only count right after a number ("200 g", not "l'olio"). */
  abbreviations?: string[];
  mass?: number;
  volume?: number;
  /** First words of a food's serving label that mean this unit. */
  labels?: string[];
  /** Falls back to the food's serving (and for 'piatto' only when it is a full plate). */
  container?: boolean;
  piece?: boolean;
  package?: boolean;
  /** Grams for foods with nothing of their own, by category. */
  byCategory?: Partial<Record<FoodCategory, number>>;
  fallback?: number;
  /** Fraction of another unit (piattino = half a piatto). */
  of?: { unit: UnitKey; share: number };
  /** Name-specific sizes: a bottle of wine is 750 ml. */
  byName?: { pattern: RegExp; amount: number }[];
}

export const UNITS: UnitDef[] = [
  { key: 'g', words: ['grammi', 'grammo', 'gramm'], abbreviations: ['g', 'gr', 'grm'], mass: 1, explicit: true },
  { key: 'kg', words: ['chilo', 'chili', 'kilo', 'kili', 'chilogrammi', 'chilogrammo', 'kilogrammi'], abbreviations: ['kg'], mass: 1000, explicit: true },
  { key: 'etto', words: ['etto', 'etti'], abbreviations: ['hg'], mass: 100, explicit: true },
  { key: 'ml', words: ['millilitri', 'millilitro'], abbreviations: ['ml'], volume: 1, explicit: true },
  { key: 'cl', words: ['centilitri', 'centilitro'], abbreviations: ['cl'], volume: 10, explicit: true },
  { key: 'dl', words: ['decilitri', 'decilitro'], abbreviations: ['dl'], volume: 100, explicit: true },
  { key: 'l', words: ['litro', 'litri'], abbreviations: ['l', 'lt'], volume: 1000, explicit: true },
  {
    key: 'cucchiaio',
    words: ['cucchiaio', 'cucchiai', 'cucchiaiata', 'cucchiaiate', 'cucchiaione'],
    volume: 15,
    labels: ['cucchiaio'],
    byCategory: { cheese: 10, cereals: 10, sweets: 15, condiments: 15, dairy: 15, legumes: 15, fruit: 15, vegetables: 15 },
    fallback: 15,
  },
  {
    key: 'cucchiaino',
    words: ['cucchiaino', 'cucchiaini'],
    volume: 5,
    labels: ['cucchiaino'],
    byCategory: { cheese: 3, cereals: 3 },
    fallback: 5,
  },
  { key: 'tazza', words: ['tazza', 'tazze', 'tazzona'], volume: 250, labels: ['tazza'], byCategory: { cereals: 40, fruit: 150 }, fallback: 250 },
  { key: 'tazzina', words: ['tazzina', 'tazzine'], volume: 40, labels: ['tazzina'] },
  { key: 'bicchiere', words: ['bicchiere', 'bicchieri', 'bicchierone'], volume: 200, labels: ['bicchiere'] },
  { key: 'bicchierino', words: ['bicchierino', 'bicchierini', 'cicchetto', 'shot'], volume: 40, labels: ['bicchierino'] },
  { key: 'calice', words: ['calice', 'calici'], volume: 150, labels: ['calice', 'bicchiere'] },
  { key: 'flute', words: ['flute'], volume: 125, labels: ['flute'] },
  {
    key: 'bottiglia',
    words: ['bottiglia', 'bottiglie'],
    volume: 500,
    labels: ['bottiglia'],
    byName: [{ pattern: /\bvino|prosecco|spumante|champagne/, amount: 750 }],
  },
  { key: 'bottiglietta', words: ['bottiglietta', 'bottigliette', 'bottiglina'], volume: 330, labels: ['bottiglietta'] },
  { key: 'lattina', words: ['lattina', 'lattine'], volume: 330, labels: ['lattina'] },
  { key: 'boccale', words: ['boccale', 'boccali'], volume: 400 },
  { key: 'pinta', words: ['pinta', 'pinte'], volume: 500 },
  {
    key: 'fetta',
    words: ['fetta', 'fette', 'fettona', 'fettone'],
    labels: ['fetta'],
    byCategory: { cheese: 25, bread: 40, sweets: 80, fruit: 150, vegetables: 50, fast_food: 100, ready_meals: 150, fish: 15, dairy: 25 },
    fallback: 30,
  },
  {
    key: 'fettina',
    words: ['fettina', 'fettine'],
    labels: ['fettina'],
    byCategory: { cheese: 15, bread: 25, sweets: 50, fruit: 80, fish: 10 },
    fallback: 20,
  },
  {
    key: 'pezzo',
    words: ['pezzo', 'pezzi'],
    piece: true,
    container: true,
    byCategory: { cheese: 30, bread: 50, sweets: 50, fast_food: 120, meat: 100, fruit: 100, fish: 100, vegetables: 100 },
    fallback: 50,
  },
  { key: 'pezzetto', words: ['pezzetto', 'pezzetti', 'pezzettino', 'pezzettini'], of: { unit: 'pezzo', share: 0.5 } },
  {
    key: 'piatto',
    words: ['piatto', 'piatti', 'piattone'],
    labels: ['piatto'],
    container: true,
    byCategory: {
      meat: 150, fish: 150, cheese: 100, vegetables: 200, legumes: 250, pasta: 250, cereals: 250, fruit: 200, sweets: 150,
      ready_meals: 300, fast_food: 250,
    },
    fallback: 250,
  },
  { key: 'piattino', words: ['piattino', 'piattini'], of: { unit: 'piatto', share: 0.5 } },
  { key: 'porzione', words: ['porzione', 'porzioni', 'porzioncina'], labels: ['porzione'], container: true, piece: true, fallback: 100 },
  {
    key: 'ciotola',
    words: ['ciotola', 'ciotole', 'ciotolina', 'scodella', 'scodelle', 'bowl'],
    volume: 300,
    labels: ['ciotola', 'scodella', 'tazza'],
    byCategory: { cereals: 40, fruit: 150, vegetables: 150, dairy: 150, legumes: 250, ready_meals: 300 },
    fallback: 250,
  },
  { key: 'coppetta', words: ['coppetta', 'coppette', 'coppettina'], labels: ['coppetta'], fallback: 150 },
  { key: 'vasetto', words: ['vasetto', 'vasetti', 'vasettino', 'barattolino'], labels: ['vasetto'], fallback: 125 },
  {
    key: 'scatoletta',
    words: ['scatoletta', 'scatolette', 'scatola', 'scatole', 'barattolo', 'barattoli', 'latta'],
    labels: ['scatoletta', 'scatola', 'barattolo'],
    byCategory: { fish: 80, legumes: 240, vegetables: 240, condiments: 400, meat: 90 },
    fallback: 200,
  },
  {
    key: 'pacco',
    words: ['pacco', 'pacchi', 'confezione', 'confezioni'],
    labels: ['confezione', 'pacco'],
    package: true,
    byCategory: { pasta: 500, cereals: 375, vegetables: 450, legumes: 500, sweets: 350, bread: 300, snacks: 150, cheese: 200, dairy: 500 },
    fallback: 250,
  },
  {
    key: 'pacchetto',
    words: ['pacchetto', 'pacchetti', 'pacchettino'],
    labels: ['pacchetto', 'confezione'],
    byCategory: { snacks: 30, sweets: 30, bread: 25 },
    fallback: 30,
  },
  {
    key: 'busta',
    words: ['busta', 'buste', 'sacchetto', 'sacchetti', 'bustone'],
    labels: ['busta', 'pacchetto', 'sacchetto'],
    byCategory: { snacks: 50, vegetables: 125, fruit: 150 },
    fallback: 100,
  },
  { key: 'vaschetta', words: ['vaschetta', 'vaschette'], labels: ['vaschetta'], byCategory: { fruit: 250, sweets: 500 }, fallback: 250 },
  {
    key: 'bustina',
    words: ['bustina', 'bustine'],
    labels: ['bustina'],
    byName: [{ pattern: /ketchup|maionese|senape|salsa/, amount: 12 }],
    byCategory: { condiments: 5 },
    fallback: 5,
  },
  {
    key: 'manciata',
    words: ['manciata', 'manciate', 'manciatina', 'pugno', 'pugnetto'],
    labels: ['manciata'],
    byCategory: { snacks: 30, fruit: 40, cereals: 20, vegetables: 40, sweets: 25, legumes: 40 },
    fallback: 30,
  },
  {
    key: 'spalmata',
    words: ['spalmata', 'spalmate', 'spalmatina'],
    byCategory: { cheese: 20, sweets: 15, condiments: 10 },
    fallback: 15,
  },
  { key: 'noce', words: ['noce'], labels: ['noce'], mass: 10 },
  { key: 'dito', words: ['dito', 'dita'], volume: 30 },
  { key: 'spicchio', words: ['spicchio', 'spicchi'], fallback: 5 },
  { key: 'quadretto', words: ['quadretto', 'quadretti', 'quadrettino', 'quadratino', 'quadratini', 'quadrato', 'quadrati'], mass: 5 },
  { key: 'trancio', words: ['trancio', 'tranci', 'trancetto'], labels: ['trancio'], byCategory: { fish: 150, fast_food: 120, meat: 150 }, fallback: 120 },
  { key: 'filetto', words: ['filetto', 'filetti'], labels: ['filetto', 'filetti'], byCategory: { fish: 150, meat: 150 }, fallback: 150 },
  { key: 'mestolo', words: ['mestolo', 'mestoli', 'mestolata'], volume: 150 },
  { key: 'misurino', words: ['misurino', 'misurini', 'scoop'], labels: ['misurino'], fallback: 30 },
  { key: 'scaglia', words: ['scaglia', 'scaglie', 'scaglietta', 'scagliette'], mass: 5 },
  { key: 'grappolo', words: ['grappolo', 'grappoli'], labels: ['grappolo'], fallback: 150 },
];

export const UNIT_BY_KEY = new Map(UNITS.map((u) => [u.key, u]));
export const UNIT_BY_WORD = new Map<string, UnitDef>();
export const UNIT_BY_ABBREVIATION = new Map<string, UnitDef>();
for (const u of UNITS) {
  for (const w of u.words) UNIT_BY_WORD.set(w, u);
  for (const w of u.abbreviations ?? []) UNIT_BY_ABBREVIATION.set(w, u);
}

/** Plural unit words: "fette di pane" without a number means two. */
export const PLURAL_UNIT_WORDS = new Set([
  'cucchiai', 'cucchiaiate', 'cucchiaini', 'tazze', 'tazzine', 'bicchieri', 'bicchierini', 'calici', 'bottiglie', 'bottigliette',
  'lattine', 'boccali', 'pinte', 'fette', 'fettone', 'fettine', 'pezzi', 'pezzetti', 'pezzettini', 'piatti', 'piattini', 'porzioni',
  'ciotole', 'scodelle', 'coppette', 'vasetti', 'scatolette', 'scatole', 'barattoli', 'pacchi', 'confezioni', 'pacchetti', 'buste',
  'sacchetti', 'vaschette', 'bustine', 'manciate', 'spalmate', 'dita', 'spicchi', 'quadretti', 'quadratini', 'quadrati', 'tranci',
  'filetti', 'mestoli', 'misurini', 'scaglie', 'scagliette', 'grappoli',
]);

/** Serving labels that are a natural unit (a whole jar, can, glass): counting them is not a guess. */
export const NATURAL_LABELS = new Set([
  'vasetto', 'lattina', 'bottiglia', 'bottiglietta', 'tazzina', 'tazza', 'bicchiere', 'bicchierino', 'flute', 'scatoletta',
  'scatola', 'mozzarella', 'burrata', 'pizza', 'misurino', 'confezione', 'pacchetto', 'coppetta', 'trancio', 'filetto',
  'bistecca', 'fetta', 'ciotola', 'grappolo', 'vaschetta', 'filetti',
]);

// ------------------------------------------------------------------ typical portions

/**
 * Usual portion for foods counted in pieces and without a serving: enough pieces to
 * reach these grams ("biscotti" → three biscuits).
 */
export const PIECE_PORTION_GRAMS: Partial<Record<FoodCategory, number>> = {
  sweets: 30, bread: 30, snacks: 30, cereals: 30, fruit: 150, vegetables: 150, meat: 100, fish: 100, dairy: 100,
  cheese: 40, legumes: 100, fast_food: 100, ready_meals: 250, other: 100,
};

// ------------------------------------------------------------------ meals, days, fillers

export interface MealPhrase {
  words: string[];
  meal?: ParsedMeal;
  /** Meal implied by a time of day ("stasera"): used only when no meal word is said. */
  weakMeal?: ParsedMeal;
  day?: number;
}

export const MEAL_PHRASES: MealPhrase[] = [
  { words: ['l', 'altro', 'ieri'], day: -2 },
  { words: ['ieri', 'l', 'altro'], day: -2 },
  { words: ['altro', 'ieri'], day: -2 },
  { words: ['laltroieri'], day: -2 },
  { words: ['altroieri'], day: -2 },
  { words: ['avantieri'], day: -2 },
  { words: ['ieri', 'sera'], day: -1, weakMeal: 'dinner' },
  { words: ['ieri', 'mattina'], day: -1, weakMeal: 'breakfast' },
  { words: ['ieri', 'pomeriggio'], day: -1, weakMeal: 'afternoon_snack' },
  { words: ['ieri', 'notte'], day: -1, weakMeal: 'evening_snack' },
  { words: ['ieri'], day: -1 },
  { words: ['oggi', 'pomeriggio'], day: 0, weakMeal: 'afternoon_snack' },
  { words: ['questo', 'pomeriggio'], day: 0, weakMeal: 'afternoon_snack' },
  { words: ['questa', 'mattina'], day: 0, weakMeal: 'breakfast' },
  { words: ['questa', 'sera'], day: 0, weakMeal: 'dinner' },
  { words: ['oggi'], day: 0 },
  { words: ['stamattina'], day: 0, weakMeal: 'breakfast' },
  { words: ['stamani'], day: 0, weakMeal: 'breakfast' },
  { words: ['stamane'], day: 0, weakMeal: 'breakfast' },
  { words: ['stasera'], day: 0, weakMeal: 'dinner' },
  { words: ['stanotte'], day: 0, weakMeal: 'evening_snack' },
  { words: ['nel', 'pomeriggio'], weakMeal: 'afternoon_snack' },
  { words: ['di', 'pomeriggio'], weakMeal: 'afternoon_snack' },
  { words: ['prima', 'colazione'], meal: 'breakfast' },
  { words: ['seconda', 'colazione'], meal: 'morning_snack' },
  { words: ['colazione'], meal: 'breakfast' },
  { words: ['spuntino', 'di', 'meta', 'mattina'], meal: 'morning_snack' },
  { words: ['spuntino', 'di', 'meta', 'mattinata'], meal: 'morning_snack' },
  { words: ['spuntino', 'di', 'meta', 'pomeriggio'], meal: 'afternoon_snack' },
  { words: ['spuntino', 'pomeridiano'], meal: 'afternoon_snack' },
  { words: ['spuntino', 'del', 'pomeriggio'], meal: 'afternoon_snack' },
  { words: ['spuntino', 'serale'], meal: 'evening_snack' },
  { words: ['spuntino', 'di', 'mezzanotte'], meal: 'evening_snack' },
  { words: ['spuntino', 'notturno'], meal: 'evening_snack' },
  { words: ['a', 'meta', 'mattina'], meal: 'morning_snack' },
  { words: ['a', 'meta', 'mattinata'], meal: 'morning_snack' },
  { words: ['a', 'meta', 'pomeriggio'], meal: 'afternoon_snack' },
  { words: ['meta', 'mattina'], meal: 'morning_snack' },
  { words: ['meta', 'mattinata'], meal: 'morning_snack' },
  { words: ['merenda'], meal: 'afternoon_snack' },
  { words: ['dopo', 'cena'], meal: 'evening_snack' },
  { words: ['dopocena'], meal: 'evening_snack' },
  { words: ['dopo', 'pranzo'], meal: 'lunch' },
  { words: ['spuntino'], meal: 'snack' },
  { words: ['spuntini'], meal: 'snack' },
  { words: ['brunch'], meal: 'lunch' },
  { words: ['pranzo'], meal: 'lunch' },
  { words: ['pranzato'], meal: 'lunch' },
  { words: ['mezzogiorno'], meal: 'lunch' },
  { words: ['apericena'], meal: 'dinner' },
  { words: ['aperitivo'], meal: 'afternoon_snack' },
  { words: ['cena'], meal: 'dinner' },
  { words: ['cenato'], meal: 'dinner' },
];

/** A single preposition before a meal word goes with it ("a pranzo", "per cena"). */
export const MEAL_PREPOSITIONS = new Set(['a', 'al', 'alla', 'all', 'per', 'come', 'durante', 'nel', 'nella', 'verso', 'di', 'da']);

export const WEEKDAYS: Record<string, number> = {
  domenica: 0, lunedi: 1, martedi: 2, mercoledi: 3, giovedi: 4, venerdi: 5, sabato: 6,
};

/** "alle 8", "verso le 13:30", "intorno alle 11". */
export const TIME_PREPOSITIONS = new Set(['alle', 'verso', 'intorno', 'sulle', 'ore', 'all']);

/** Places and situations: "al bar", "in ufficio", "pranzo al sacco". */
export const PLACE_PREPOSITIONS = new Set(['al', 'allo', 'alla', 'all', 'a', 'in', 'da', 'dal', 'dalla', 'dai', 'dagli', 'fuori']);
export const PLACES = new Set([
  'bar', 'casa', 'ufficio', 'lavoro', 'ristorante', 'pizzeria', 'mensa', 'trattoria', 'osteria', 'scuola', 'universita',
  'palestra', 'nonna', 'nonni', 'mamma', 'amici', 'sacco', 'volo', 'piedi', 'macchina', 'treno', 'aereo', 'spiaggia',
  'festa', 'compleanno', 'matrimonio', 'cinema', 'mcdonald', 'mcdonalds', 'autogrill', 'pub', 'paninoteca', 'gelateria',
  'pasticceria', 'rosticceria', 'kebabbaro', 'fast',
]);

/** Words that carry no food or quantity. Dropped wherever they appear. */
export const FILLERS = new Set([
  'ho', 'hai', 'ha', 'abbiamo', 'avete', 'hanno', 'sono', 'mi', 'ci', 'si', 'me', 'era', 'erano', 'c', 'poi', 'anche', 'ancora',
  'infine', 'inoltre', 'soltanto', 'solo', 'solamente', 'allora', 'ecco', 'ok', 'okay', 'diciamo', 'insomma', 'boh', 'credo',
  'penso', 'forse', 'direi', 'praticamente', 'veramente', 'davvero', 'troppo', 'altro', 'altra', 'altri', 'altre',
  'mangiato', 'mangiata', 'mangiati', 'mangiate', 'mangio', 'mangiare', 'mangiucchiato', 'sgranocchiato', 'spizzicato',
  'bevuto', 'bevuta', 'bevuti', 'bevute', 'bevo', 'bere', 'preso', 'presa', 'presi', 'prese', 'prendo', 'fatto', 'fatta',
  'fatti', 'fatte', 'faccio', 'ordinato', 'assaggiato', 'stato', 'stata', 'oltre', 'insieme', 'accompagnato', 'accompagnata',
  'accompagnati', 'accompagnate', 'qualcosa', 'roba', 'cose', 'cosa', 'ieri', 'oggi',
  'mio', 'mia', 'miei', 'mie', 'tuo', 'tua', 'solito', 'solita', 'soliti', 'solite',
]);

/** Words that split two foods. A food name that spans them is kept whole (pasta e fagioli). */
export const CONNECTORS = new Set(['e', 'ed', 'con', 'col', 'coi', 'piu', 'poi', 'su', 'sul', 'sulla', 'sullo', 'sull', 'sui', 'sulle', 'nonche']);

/** Leading articles and partitives: "dei pomodorini", "il latte". */
export const LEADING_ARTICLES = new Set([
  'il', 'lo', 'la', 'l', 'i', 'gli', 'le', 'del', 'dello', 'della', 'dell', 'dei', 'degli', 'delle', 'di', 'd', 'de', 'un', 'uno', 'una',
]);

export const PARTITIVES = new Set(['di', 'd', 'del', 'dello', 'della', 'dell', 'dei', 'degli', 'delle', 'de']);

export const APPROXIMATORS = new Set(['circa', 'quasi', 'sui', 'sulle', 'sugli', 'intorno', 'incirca', 'almeno', 'massimo', 'tipo', 'meno']);

/**
 * Describing words a food can do without when nothing in the database carries them
 * ("zucchine grigliate" → Zucchine, "tè verde" → Tè). Folded stems.
 */
export const SOFT_STEMS = new Set([
  'fresc', 'cald', 'fredd', 'tiepid', 'grigliat', 'griglia', 'bollit', 'less', 'lessat', 'vapor', 'saltat', 'arrost', 'forn',
  'fritt', 'crud', 'cott', 'ripassat', 'padell', 'gratinat', 'grattugiat', 'verd', 'ner', 'ross', 'bianc', 'giall', 'normal',
  'classic', 'solit', 'buon', 'buonissim', 'piccol', 'grand', 'medi', 'abbondant', 'casaling', 'casa', 'nonn', 'mamm',
  'homemad', 'bio', 'biologic', 'light', 'natural', 'frizzant', 'gassat', 'lisc', 'fatt', 'mio', 'mia', 'miei', 'mie',
  'vuot', 'sempl', 'condit', 'scondit', 'integral', 'artigianal', 'industrial', 'confezionat', 'surgelat', 'sgocciolat',
]);

/** Water goes to the water log. */
export const WATER_PHRASES = [
  'acqua', 'acqua naturale', 'acqua frizzante', 'acqua gassata', 'acqua liscia', 'acqua minerale', 'acqua del rubinetto',
  'acqua fresca', 'acqua calda', 'acqua tiepida', 'acqua e limone', 'acqua col limone', 'acqua con limone',
];

// ------------------------------------------------------------------ curated defaults

export interface DefaultRule {
  phrases: string[];
  /** Database name for the food as eaten (cooked). */
  name: string;
  /** Used when the amount is a weight or a pack ("80 g di pasta" is dry pasta). */
  raw?: string;
  /** A different food for a unit ("un pacchetto di patatine" → in busta). */
  byUnit?: Partial<Record<UnitKey, string>>;
}

/**
 * The most common meaning of short words and brands. Only used when the user has no
 * personal food, scanned product or learned rule that fits better.
 */
export const DEFAULTS: DefaultRule[] = [
  { phrases: ['pasta', 'pasta in bianco', 'pasta di semola'], name: 'Pasta di semola (cotta)', raw: 'Pasta di semola (cruda)', byUnit: { pacco: 'Pasta di semola (cruda)' } },
  { phrases: ['riso', 'riso bianco', 'riso in bianco'], name: 'Riso bianco (cotto)', raw: 'Riso bianco (crudo)', byUnit: { pacco: 'Riso bianco (crudo)' } },
  { phrases: ['riso integrale'], name: 'Riso integrale (cotto)', raw: 'Riso integrale (crudo)' },
  { phrases: ['couscous', 'cous cous', 'cuscus'], name: 'Couscous (cotto)', raw: 'Couscous (crudo)' },
  { phrases: ['quinoa'], name: 'Quinoa (cotta)', raw: 'Quinoa (cruda)' },
  { phrases: ['pasta al sugo', 'pasta col sugo', 'pasta sugo', 'pasta al pomodoro', 'pasta pomodoro', 'pasta con il pomodoro', 'pasta con il sugo'], name: 'Spaghetti al pomodoro' },
  { phrases: ['latte'], name: 'Latte parzialmente scremato' },
  { phrases: ['caffe', 'caffe lungo', 'caffe ristretto', 'caffettino'], name: 'Caffè espresso' },
  { phrases: ['caffellatte', 'caffe latte', 'caffe e latte', 'latte e caffe', 'latte macchiato'], name: 'Latte macchiato' },
  { phrases: ['te', 'te caldo'], name: 'Tè (senza zucchero)' },
  { phrases: ['tisana', 'camomilla', 'infuso', 'infuso alla frutta'], name: 'Tisana (senza zucchero)' },
  { phrases: ['te freddo', 'estathe', 'estate'], name: 'Tè freddo al limone' },
  { phrases: ['olio', 'olio d oliva', 'olio di oliva', 'olio evo', 'olio extra vergine', 'olio extravergine'], name: "Olio extravergine d'oliva" },
  { phrases: ['tonno', 'tonno in scatola'], name: "Tonno sott'olio (sgocciolato)" },
  { phrases: ['yogurt', 'yogurt bianco'], name: 'Yogurt bianco intero' },
  { phrases: ['yogurt greco'], name: 'Yogurt greco 0% grassi' },
  { phrases: ['uovo', 'uova'], name: 'Uovo intero' },
  { phrases: ['pollo', 'petto di pollo'], name: 'Petto di pollo ai ferri', raw: 'Petto di pollo (crudo)' },
  { phrases: ['tacchino', 'petto di tacchino'], name: 'Petto di tacchino (crudo)' },
  { phrases: ['pane'], name: 'Pane comune' },
  { phrases: ['panino', 'rosetta', 'michetta'], name: 'Panino (rosetta)' },
  { phrases: ['pizza'], name: 'Pizza margherita' },
  { phrases: ['birra', 'birretta', 'bionda'], name: 'Birra chiara' },
  { phrases: ['vino', 'rosso', 'vino rosso'], name: 'Vino rosso' },
  { phrases: ['bianco', 'vino bianco'], name: 'Vino bianco' },
  { phrases: ['rosato', 'vino rosato'], name: 'Vino rosato' },
  { phrases: ['cornetto', 'cornetto vuoto', 'cornetto semplice'], name: 'Cornetto semplice' },
  { phrases: ['gelato'], name: 'Gelato alla crema' },
  { phrases: ['mozzarella'], name: 'Mozzarella vaccina' },
  { phrases: ['prosciutto', 'crudo'], name: 'Prosciutto crudo' },
  { phrases: ['cotto'], name: 'Prosciutto cotto' },
  { phrases: ['biscotti', 'biscotto'], name: 'Biscotti frollini' },
  { phrases: ['cereali'], name: 'Corn flakes' },
  { phrases: ['frutta', 'frutta fresca'], name: 'Macedonia di frutta' },
  { phrases: ['verdure', 'verdura', 'verdure miste', 'contorno di verdure'], name: 'Verdure grigliate' },
  { phrases: ['insalata', 'insalata verde', 'lattuga'], name: 'Insalata (lattuga)' },
  { phrases: ['insalatona', 'insalata mista'], name: 'Insalata mista condita' },
  { phrases: ['marmellata', 'confettura'], name: 'Confettura di frutta' },
  { phrases: ['nutella', 'crema di nocciole', 'crema spalmabile'], name: 'Crema spalmabile nocciole e cacao' },
  { phrases: ['philadelphia', 'formaggio spalmabile', 'formaggino'], name: 'Formaggio fresco spalmabile' },
  { phrases: ['coca cola', 'coca', 'cocacola', 'cola', 'pepsi'], name: 'Bevanda tipo cola' },
  { phrases: ['coca zero', 'coca cola zero', 'cola zero', 'coca light', 'pepsi zero'], name: 'Bevanda tipo cola senza zucchero' },
  { phrases: ['fanta'], name: 'Aranciata' },
  { phrases: ['sprite', 'gassosa'], name: 'Limonata' },
  { phrases: ['red bull', 'redbull', 'monster', 'energy drink'], name: 'Bevanda energetica' },
  { phrases: ['gatorade', 'powerade'], name: 'Bevanda isotonica' },
  { phrases: ['oro saiwa', 'plasmon', 'biscotti secchi'], name: 'Biscotti secchi' },
  { phrases: ['macine', 'gocciole', 'galletti', 'abbracci', 'tarallucci', 'pan di stelle'], name: 'Biscotti frollini' },
  { phrases: ['ringo', 'oreo', 'baiocchi'], name: 'Biscotti farciti al cioccolato' },
  { phrases: ['tuc', 'ritz', 'crackers', 'cracker'], name: 'Cracker salati' },
  { phrases: ['pringles', 'san carlo', 'chips'], name: 'Patatine in busta' },
  { phrases: ['fonzies'], name: 'Snack di mais soffiato' },
  { phrases: ['kinder', 'cioccolata al latte'], name: 'Cioccolato al latte' },
  { phrases: ['ferrero rocher', 'rocher', 'pralina', 'praline'], name: 'Praline al cioccolato' },
  { phrases: ['mars', 'snickers', 'twix', 'bounty'], name: 'Barretta al cioccolato e caramello' },
  { phrases: ['kinder bueno', 'kit kat', 'kitkat', 'wafer'], name: 'Wafer alla nocciola' },
  { phrases: ['cioccolato', 'cioccolata fondente', 'fondente'], name: 'Cioccolato fondente 70%' },
  { phrases: ['patatine'], name: 'Patatine fritte', byUnit: { pacchetto: 'Patatine in busta', busta: 'Patatine in busta', pacco: 'Patatine in busta' } },
  { phrases: ['patatina'], name: 'Patatine in busta', byUnit: { porzione: 'Patatine fritte', piatto: 'Patatine fritte' } },
  { phrases: ['hamburger'], name: 'Hamburger (panino)' },
  { phrases: ['cotoletta'], name: 'Cotoletta alla milanese' },
  { phrases: ['bistecca'], name: 'Bistecca di manzo (cruda)' },
  { phrases: ['sushi'], name: 'Sushi maki al salmone' },
  { phrases: ['fagioli'], name: 'Fagioli borlotti lessati' },
  { phrases: ['ceci'], name: 'Ceci lessati', raw: 'Ceci secchi' },
  { phrases: ['lenticchie'], name: 'Lenticchie lessate', raw: 'Lenticchie secche' },
  { phrases: ['succo', 'succo di frutta', 'succhino'], name: 'Succo ACE' },
  { phrases: ['spremuta', 'spremuta di arancia', 'spremuta d arancia'], name: "Spremuta d'arancia" },
  { phrases: ['parmigiano', 'parmigiano grattugiato'], name: 'Parmigiano Reggiano' },
  { phrases: ['grana', 'grana grattugiato', 'formaggio grattugiato'], name: 'Grana Padano' },
  { phrases: ['salmone'], name: 'Salmone (crudo)' },
  { phrases: ['risotto'], name: 'Risotto alla milanese' },
  { phrases: ['piadina', 'piada'], name: 'Piadina' },
  { phrases: ['toast'], name: 'Toast prosciutto e formaggio' },
  { phrases: ['porridge'], name: "Porridge d'avena con latte" },
  { phrases: ['avena', 'fiocchi d avena', 'fiocchi di avena'], name: "Fiocchi d'avena" },
  { phrases: ['spinaci'], name: 'Spinaci' },
  { phrases: ['patate'], name: 'Patate' },
  { phrases: ['zucchine'], name: 'Zucchine' },
  { phrases: ['minestra', 'minestrone'], name: 'Minestrone di verdure' },
  { phrases: ['brodo'], name: 'Brodo di carne' },
  { phrases: ['olive'], name: 'Olive verdi in salamoia' },
  { phrases: ['frittata'], name: 'Frittata' },
  { phrases: ['caprese'], name: 'Insalata caprese' },
  { phrases: ['frutti di bosco'], name: 'Mirtilli' },
];
