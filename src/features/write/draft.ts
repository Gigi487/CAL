import type { NewEntryInput, TemplateItemInput } from '@/database/repositories';
import { portionContextOf } from '@/database/mappers';
import { entrySourceForFood } from '@/features/food/source';
import {
  isExactUnit,
  phraseKey,
  resolveAmount,
  usualPortion,
  VAGUE_SHARE,
  type MealTextResult,
  type MealTextRow,
  type ParsedMeal,
  type TextFood,
  type TextRules,
  type UnitKey,
  type VagueKey,
} from '@/services/meal-text';
import { toBaseQuantity } from '@/services/nutrition/portions';
import type { Food, MealType } from '@/types/domain';
import type { Lang } from '@/i18n';

/**
 * "Scrivi cosa hai mangiato", steps 5 to 7 (MIGLIORAMENTI.txt): the rows to confirm,
 * the user's changes on top of what Cal read, what goes into the diary and what Cal
 * learns from the changes. Pure functions: the screen only holds state and draws.
 */

export type Chip = 'poco' | 'normale' | 'tanto';
export const CHIPS: readonly Chip[] = ['poco', 'normale', 'tanto'];

/** What the user changed on one row. Kept by row id, so it survives edits to the sentence. */
export interface RowEdit {
  /** Another food, or the food found for a row Cal could not match. */
  food?: TextFood;
  /** Grams (ml for drinks) typed by the user. */
  typed?: number;
  chip?: Chip;
  removed?: boolean;
}

export interface DraftRow extends MealTextRow {
  /** Stable across re-reads of the sentence: the written words and their occurrence. */
  id: string;
  /** What Cal worked out for the current food, before chips or typed grams. */
  suggested: number;
  /** That amount was a guess (vague word, no quantity, generic unit): the row offers poco/normale/tanto. */
  guessed: boolean;
  changedFood: boolean;
  typed: boolean;
  chip: Chip | null;
}

/** Ids by written words: the second "pane" in a sentence is "pane#1". */
export function rowIds(rows: readonly MealTextRow[]): string[] {
  const seen = new Map<string, number>();
  return rows.map((r) => {
    const base = phraseKey(r.written) || r.written.trim().toLowerCase();
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return `${base}#${n}`;
  });
}

export function draftRows(result: MealTextResult, edits: ReadonlyMap<string, RowEdit>, rules: TextRules): DraftRow[] {
  const ids = rowIds(result.rows);
  const out: DraftRow[] = [];
  result.rows.forEach((row, k) => {
    const id = ids[k]!;
    const edit = edits.get(id);
    if (edit?.removed) return;
    const base: DraftRow = { ...row, id, suggested: row.amount, guessed: row.estimated, changedFood: false, typed: false, chip: null };
    if (row.template) {
      out.push(base);
      return;
    }
    if (row.water) {
      out.push(edit?.typed != null ? { ...base, amount: edit.typed, estimated: false, typed: true } : base);
      return;
    }
    const food = edit?.food ?? row.food;
    if (!food) {
      out.push(base);
      return;
    }
    let draft = base;
    if (edit?.food && edit.food.id !== row.food?.id) {
      // The amount is always worked out for the food it refers to.
      const amt = resolveAmount(row.item, food, rules);
      draft = { ...draft, food, via: 'personal', amount: amt.amount, suggested: amt.amount, estimated: amt.estimated, guessed: amt.estimated, portion: amt.portion, changedFood: true };
    }
    if (edit?.typed != null) {
      draft = { ...draft, amount: edit.typed, estimated: false, typed: true };
    } else if (edit?.chip) {
      const portion = draft.portion > 0 ? draft.portion : usualPortion(food, rules);
      draft = { ...draft, amount: VAGUE_SHARE[edit.chip] * portion, estimated: true, chip: edit.chip };
    }
    out.push(draft);
  });
  return out;
}

/** Energy of a row as it would be logged. */
export const rowKcal = (row: DraftRow): number => (row.food?.kcal100 != null ? (row.food.kcal100 * row.amount) / 100 : 0);

/** Only the estimates that weigh: oils, butter, cheese, nuts, sugar, sauces (≥ 300 kcal per 100). */
export const isHeavyEstimate = (row: DraftRow): boolean => row.estimated && (row.food?.kcal100 ?? 0) >= 300;

/** "spuntino" with no meal name: the snack nearest to the time said, or to now. */
export function resolveMeal(parsed: ParsedMeal | null, time: string | null, now: Date): MealType | null {
  if (!parsed) return null;
  if (parsed !== 'snack') return parsed;
  const [h, m] = time ? time.split(':').map(Number) : [now.getHours(), now.getMinutes()];
  const minutes = (h ?? 0) * 60 + (m ?? 0);
  return minutes < 720 ? 'morning_snack' : minutes < 1110 ? 'afternoon_snack' : 'evening_snack';
}

/** Generic foods carry an English name for the English interface. */
export const textFoodName = (f: Pick<TextFood, 'name' | 'altName' | 'source'>, lang: Lang): string =>
  lang === 'en' && f.source === 'generic' && f.altName ? f.altName : f.name;

/** A food picked in the search sheet, as the reader sees it (usage is not needed there). */
export function textFoodOf(food: Food): TextFood {
  return {
    id: food.id,
    name: food.name,
    brand: food.brand,
    altName: food.altName,
    source: food.source,
    category: food.category,
    basis: food.basis,
    servingSize: food.servingSize,
    servingLabel: food.servingLabel,
    pieceWeight: food.pieceWeight,
    packageSize: food.packageSize,
    density: food.density,
    kcal100: food.nutrients.energyKcal ?? null,
    useCount: 0,
    lastBaseAmount: null,
  };
}

const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * The diary entry of a food row. Whole pieces stay pieces ("2 pezzi" of eggs); every
 * other amount is logged in grams or ml. Estimates stay marked as estimates.
 */
export function entryFor(row: DraftRow, food: Food, ctx: { date: string; meal: MealType; time: string | null; lang: Lang }): NewEntryInput {
  const portionContext = portionContextOf(food);
  const count = row.item.count;
  let amount = round1(row.amount);
  let unit: NewEntryInput['unit'] = food.basis === '100ml' ? 'ml' : 'g';
  if (!row.typed && !row.chip && count != null && count > 0 && !row.item.unit && (row.item.size || 1) === 1 && food.pieceWeight) {
    const pieces = toBaseQuantity(count, 'piece', portionContext)?.baseQuantity;
    if (pieces != null && Math.abs(pieces - row.amount) < 0.5) {
      amount = count;
      unit = 'piece';
    }
  }
  return {
    date: ctx.date,
    mealType: ctx.meal,
    foodId: food.id,
    recipeId: food.recipeId,
    name: textFoodName(food, ctx.lang),
    brand: food.brand,
    amount,
    unit,
    per100: food.nutrients,
    basis: food.basis,
    portionContext,
    dataSource: entrySourceForFood(food),
    valueSources: food.valueSources,
    isEstimated: row.estimated || food.isEstimated,
    time: ctx.time,
  };
}

/** The same foods as a pasto abituale: next time they are one tap away, with no sentence to read. */
export function templateItemsOf(entries: readonly NewEntryInput[]): TemplateItemInput[] {
  return entries.map((e) => ({
    foodId: e.foodId ?? null,
    recipeId: e.recipeId ?? null,
    name: e.name,
    brand: e.brand ?? null,
    amount: e.amount,
    unit: e.unit,
    per100: e.per100,
    basis: e.basis,
    portionContext: e.portionContext ?? { basis: e.basis },
    dataSource: e.dataSource,
    valueSources: e.valueSources,
    isEstimated: e.isEstimated,
  }));
}

export function defaultTemplateName(names: readonly string[], max = 40): string {
  let out = '';
  for (const n of names) {
    const next = out ? `${out}, ${n}` : n;
    if (next.length > max) return out || n.slice(0, max);
    out = next;
  }
  return out;
}

export type RuleWrite =
  | { kind: 'alias'; key: string; written: string; foodId: string }
  | { kind: 'portion'; foodId: string; quantity: number }
  | { kind: 'vague'; vague: VagueKey; written: string; foodId: string; quantity: number }
  | { kind: 'unit'; unit: UnitKey; written: string; foodId: string; quantity: number };

/**
 * Step 7: what the confirmed rows teach, always for one food.
 * - another food picked: the written words point to it from now on;
 * - grams typed over an estimate: the vague word, the unit, the piece or the usual
 *   portion of that food takes the new value (sizes like "grande" are taken out).
 * Chips are a one-off ("this time a lot") and an exact measure ("200 g") is not a
 * guess: neither teaches anything.
 */
export function learnFrom(rows: readonly DraftRow[]): RuleWrite[] {
  const out: RuleWrite[] = [];
  for (const row of rows) {
    const food = row.food;
    if (!food || row.water || row.template) continue;
    if (row.changedFood) {
      const key = phraseKey(row.written);
      if (key) out.push({ kind: 'alias', key, written: row.written.trim(), foodId: food.id });
    }
    if (!row.typed || !(row.amount > 0)) continue;
    if (row.suggested > 0 && Math.abs(row.amount - row.suggested) / row.suggested <= 0.02) continue;
    const item = row.item;
    const size = item.size > 0 ? item.size : 1;
    if (isExactUnit(item.unit)) continue;
    if (item.unit) {
      out.push({ kind: 'unit', unit: item.unit, written: item.unitText ?? item.unit, foodId: food.id, quantity: round1(row.amount / ((item.count ?? 1) * size)) });
    } else if (item.vague) {
      out.push({ kind: 'vague', vague: item.vague, written: item.quantityText ?? item.vague, foodId: food.id, quantity: round1(row.amount / size) });
    } else if (item.count != null && item.count > 0) {
      out.push({ kind: 'unit', unit: 'pezzo', written: 'pezzo', foodId: food.id, quantity: round1(row.amount / (item.count * size)) });
    } else {
      out.push({ kind: 'portion', foodId: food.id, quantity: round1(row.amount / size) });
    }
  }
  return out;
}
