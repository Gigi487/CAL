import type { FoodCategory, FoodSource, MealType, NutritionBasis } from '@/types/domain';

/** Meal said in the sentence. 'snack' (spuntino) is resolved by the clock. */
export type ParsedMeal = MealType | 'snack';

/** Vague quantity words, each a fixed share of that food's usual portion (see lexicon). */
export type VagueKey = 'pochino' | 'poco' | 'qualche' | 'normale' | 'tanto' | 'assaggio' | 'qb' | 'pizzico' | 'spolverata' | 'goccio';

/** Household units, canonical keys (see lexicon UNITS). */
export type UnitKey =
  | 'g'
  | 'kg'
  | 'etto'
  | 'ml'
  | 'cl'
  | 'dl'
  | 'l'
  | 'cucchiaio'
  | 'cucchiaino'
  | 'tazza'
  | 'tazzina'
  | 'bicchiere'
  | 'bicchierino'
  | 'calice'
  | 'flute'
  | 'bottiglia'
  | 'bottiglietta'
  | 'lattina'
  | 'boccale'
  | 'pinta'
  | 'fetta'
  | 'fettina'
  | 'pezzo'
  | 'pezzetto'
  | 'piatto'
  | 'piattino'
  | 'porzione'
  | 'ciotola'
  | 'coppetta'
  | 'vasetto'
  | 'scatoletta'
  | 'pacco'
  | 'pacchetto'
  | 'busta'
  | 'vaschetta'
  | 'bustina'
  | 'manciata'
  | 'spalmata'
  | 'noce'
  | 'dito'
  | 'spicchio'
  | 'quadretto'
  | 'trancio'
  | 'filetto'
  | 'mestolo'
  | 'misurino'
  | 'scaglia'
  | 'grappolo';

/** One food as Step 2 left it: words copied from the sentence, nothing computed yet. */
export interface ParsedItem {
  /** Food words exactly as written ("cornetto", "olio evo"). */
  foodText: string;
  /** Quantity words as written ("mezzo", "un po'", "200", "un etto e mezzo"), or null. */
  quantityText: string | null;
  /** Unit words as written ("bustine", "cucchiaio"), or null. */
  unitText: string | null;
  /** Interpreted number (counts or units); null when none was said. */
  count: number | null;
  vague: VagueKey | null;
  unit: UnitKey | null;
  /** Size word multiplier ("piatto abbondante" 1.5, "birra piccola"), 1 when none. */
  size: number;
  /** Size word as written, kept for drinks with their own sizes (birra media). */
  sizeWord: string | null;
  /** "circa", "più o meno": the user said the amount is approximate. */
  approximate: boolean;
  /** Folded food words, in order (for matching), and the same words as written. */
  tokens: string[];
  surfaces: string[];
  /** Position of the food words in the sentence. */
  foodStart: number;
  foodEnd: number;
}

export interface ParsedSentence {
  items: ParsedItem[];
  meal: ParsedMeal | null;
  /** 0 today, -1 yesterday...; null when the sentence names no day. */
  dayOffset: number | null;
  /** "verso le 11" → "11:00", used to infer the meal when no meal word is said. */
  time: string | null;
  /** Meal and day words as written, for the confirmation header. */
  mealText: string | null;
  dayText: string | null;
}

/** A food Cal can match, built from the database (or the seed in tests). */
export interface TextFood {
  id: string;
  name: string;
  brand: string | null;
  altName: string | null;
  source: FoodSource;
  category: FoodCategory;
  basis: NutritionBasis;
  servingSize: number | null;
  servingLabel: string | null;
  pieceWeight: number | null;
  packageSize: number | null;
  density: number | null;
  kcal100: number | null;
  /** How many times the user logged it, and the last amount in the food's base unit. */
  useCount: number;
  lastBaseAmount: number | null;
}

/** A pasto abituale offered to the matcher as one block. */
export interface TextTemplate {
  id: string;
  name: string;
  mealType: MealType | null;
}

/** Learned rules, keyed by food (see food_rules). */
export interface TextRules {
  /** canonical written key → food id */
  alias: Map<string, string>;
  /** food id → usual portion (base unit) */
  portion: Map<string, number>;
  /** `${vague}|${foodId}` → base amount */
  vague: Map<string, number>;
  /** `${unit}|${foodId}` → base amount per unit */
  unit: Map<string, number>;
}

export const emptyRules = (): TextRules => ({ alias: new Map(), portion: new Map(), vague: new Map(), unit: new Map() });

export type MatchVia = 'alias' | 'personal' | 'template' | 'scanned' | 'database' | 'water';

/** One confirmation row. */
export interface MealTextRow {
  key: string;
  /** Words as written. */
  written: string;
  quantityText: string | null;
  unitText: string | null;
  food: TextFood | null;
  template: TextTemplate | null;
  via: MatchVia | null;
  water: boolean;
  /** Amount in the food's base unit (g, or ml for 100 ml foods and water). */
  amount: number;
  /** Cal guessed the amount (vague word, no quantity, generic unit size, "circa"). */
  estimated: boolean;
  /** The usual portion for the poco/normale/tanto buttons, base unit. */
  portion: number;
  vague: VagueKey | null;
  unit: UnitKey | null;
  count: number | null;
  /** The parsed piece behind the row: amounts are worked out again from it when the food changes. */
  item: ParsedItem;
}

export interface MealTextResult {
  rows: MealTextRow[];
  meal: ParsedMeal | null;
  dayOffset: number | null;
  time: string | null;
  mealText: string | null;
  dayText: string | null;
}
