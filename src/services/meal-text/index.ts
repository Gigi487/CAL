import { FILLERS, SOFT_STEMS, UNIT_BY_KEY } from './lexicon';
import { isTightMatch, matchWords, type FoodIndex, type MatchResult } from './match';
import { STOPWORDS, contentStems, fold } from './normalize';
import { parseMealText, type SegmentItem } from './parse';
import { resolveAmount, waterAmount } from './quantity';
import type { MealTextResult, MealTextRow, ParsedItem, TextRules, TextTemplate, UnitKey } from './types';

export * from './types';
export { buildFoodIndex, type FoodIndex } from './match';
export { portionContext, resolveAmount, typicalPortion, unitSize, usualPortion } from './quantity';
export { mealFromTime } from './parse';
export { VAGUE_SHARE } from './lexicon';
export { phraseKey } from './normalize';

/** "200 g", "mezzo litro": a measure, not a guess; correcting it teaches nothing. */
export const isExactUnit = (unit: UnitKey | null): boolean => !!unit && UNIT_BY_KEY.get(unit)?.explicit === true;

/**
 * "Scrivi cosa hai mangiato", steps 2 to 4: sentence → confirmation rows. Pure and
 * synchronous: the screen calls it on every keystroke.
 */
export function interpretMealText(text: string, index: FoodIndex, rules: TextRules, now: Date = new Date()): MealTextResult {
  const knows = (words: string[]) => isTightMatch(index, words, rules);
  const parsed = parseMealText(text, { now, knows });

  // A pasto abituale named in full, even when its name holds a meal or a day ("Colazione del lunedì").
  const whole = wholeTemplate(index, text);
  if (whole) {
    const row = buildRow(0, { ...EMPTY_ITEM, foodText: text.trim() }, { food: null, template: whole, via: 'template', coverF: 1 }, rules);
    return { rows: [row], meal: parsed.meal ?? whole.mealType, dayOffset: parsed.dayOffset, time: parsed.time, mealText: parsed.mealText, dayText: parsed.dayText };
  }

  // Words split by "e"/"con" that together name one food stay together (pasta e fagioli).
  const items: SegmentItem[] = [];
  for (const item of parsed.items) {
    const prev = items[items.length - 1];
    if (item.joinable && prev && isTightMatch(index, [...prev.tokens, ...item.tokens], rules)) {
      items[items.length - 1] = {
        ...prev,
        foodText: text.slice(prev.foodStart, item.foodEnd),
        foodEnd: item.foodEnd,
        tokens: [...prev.tokens, ...item.tokens],
        surfaces: [...prev.surfaces, ...item.surfaces],
        size: prev.size * item.size,
        sizeWord: item.sizeWord ?? prev.sizeWord,
      };
      continue;
    }
    items.push(item);
  }

  const rows: MealTextRow[] = [];
  for (const item of items) {
    const ctx = { unit: item.unit, raw: isRawAmount(item) };
    const match = matchWords(index, item.tokens, ctx, rules);
    if (!match && contentStems(item.tokens).length >= 2) {
      // Foods listed without commas ("bresaola rucola e grana", dictated sentences).
      const pieces = splitWords(index, item, rules);
      if (pieces) {
        pieces.forEach((p, k) => rows.push(buildRow(rows.length, k === 0 ? p.item : bare(p.item), p.match, rules)));
        continue;
      }
    }
    // Only describing words left ("buono", "fresco"): nothing to log.
    if (!match && contentStems(item.tokens).every((s) => SOFT_STEMS.has(s))) continue;
    rows.push(buildRow(rows.length, item, match, rules));
  }

  return { rows, meal: parsed.meal, dayOffset: parsed.dayOffset, time: parsed.time, mealText: parsed.mealText, dayText: parsed.dayText };
}

const EMPTY_ITEM: ParsedItem = {
  foodText: '',
  quantityText: null,
  unitText: null,
  count: null,
  vague: null,
  unit: null,
  size: 1,
  sizeWord: null,
  approximate: false,
  tokens: [],
  surfaces: [],
  foodStart: -1,
  foodEnd: -1,
};

function wholeTemplate(index: FoodIndex, text: string): TextTemplate | null {
  if (index.templates.length === 0) return null;
  const words = fold(text).replace(/'/g, ' ').split(/[^a-z0-9%]+/).filter((w) => w && !FILLERS.has(w));
  const key = contentStems(words).join(' ');
  if (!key) return null;
  return index.templates.find((t) => t.stems.length > 0 && t.stems.join(' ') === key)?.template ?? null;
}

/** A weight or a pack means the food as bought: "80 g di pasta" is dry pasta. */
function isRawAmount(item: ParsedItem): boolean {
  const def = item.unit ? UNIT_BY_KEY.get(item.unit) : undefined;
  return !!def && ((def.explicit === true && def.mass != null) || def.key === 'pacco');
}

const bare = (item: ParsedItem): ParsedItem => ({
  ...item,
  quantityText: null,
  unitText: null,
  count: null,
  vague: null,
  unit: null,
  size: 1,
  sizeWord: null,
  approximate: false,
});

/** Fewest pieces that each name a food; null unless every piece does. */
function splitWords(index: FoodIndex, item: ParsedItem, rules: TextRules): { item: ParsedItem; match: MatchResult }[] | null {
  const n = item.tokens.length;
  type Best = { pieces: number; cover: number; from: number; match: MatchResult | null } | null;
  const best: Best[] = Array.from({ length: n + 1 }, () => null);
  best[0] = { pieces: 0, cover: 0, from: -1, match: null };
  // Foods listed side by side meet word to word: never cut next to "al", "di", "con"
  // ("gelato al pistacchio" is one food, not gelato + pistacchi).
  const cuttable = (k: number) => k === 0 || k === n || (!STOPWORDS.has(item.tokens[k - 1]!) && !STOPWORDS.has(item.tokens[k]!));
  for (let j = 1; j <= n; j++) {
    if (!cuttable(j)) continue;
    for (let i = 0; i < j; i++) {
      const before = best[i];
      if (!before || !cuttable(i)) continue;
      const words = item.tokens.slice(i, j);
      const stems = contentStems(words);
      let pieces = before.pieces;
      let cover = before.cover;
      let match: MatchResult | null = null;
      if (stems.length > 0) {
        if (j - i === n) continue; // the whole phrase already failed
        match = matchWords(index, words, { unit: i === 0 ? item.unit : null, raw: i === 0 && isRawAmount(item) }, rules);
        if (!match || match.via === 'template') continue;
        pieces += 1;
        cover += match.coverF;
      }
      const cur = best[j];
      if (!cur || pieces < cur.pieces || (pieces === cur.pieces && cover > cur.cover)) best[j] = { pieces, cover, from: i, match };
    }
  }
  if (!best[n] || best[n]!.pieces < 2) return null;
  const out: { item: ParsedItem; match: MatchResult }[] = [];
  let j = n;
  while (j > 0) {
    const b = best[j]!;
    if (b.match) {
      const surfaces = item.surfaces.slice(b.from, j);
      out.unshift({ item: { ...item, foodText: surfaces.join(' '), tokens: item.tokens.slice(b.from, j), surfaces }, match: b.match });
    }
    j = b.from;
  }
  return out;
}

function buildRow(i: number, item: ParsedItem, match: MatchResult | null, rules: TextRules): MealTextRow {
  const base: MealTextRow = {
    key: `r${i}`,
    written: item.foodText,
    quantityText: item.quantityText,
    unitText: item.unitText,
    food: null,
    template: null,
    via: match?.via ?? null,
    water: false,
    amount: 0,
    estimated: false,
    portion: 0,
    vague: item.vague,
    unit: item.unit,
    count: item.count,
    item,
  };
  if (!match) return base;
  if (match.via === 'water') {
    const amount = waterAmount(item);
    return { ...base, water: true, amount, portion: 200, estimated: item.vague != null || item.approximate };
  }
  if (match.template) return { ...base, template: match.template };
  if (!match.food) return base;
  const amt = resolveAmount(item, match.food, rules);
  return { ...base, food: match.food, amount: amt.amount, estimated: amt.estimated, portion: amt.portion };
}
