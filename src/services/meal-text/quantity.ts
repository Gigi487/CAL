import { toBaseQuantity } from '@/services/nutrition/portions';
import type { PortionContext } from '@/types/domain';
import { BEER_SIZES, NATURAL_LABELS, PIECE_PORTION_GRAMS, UNIT_BY_KEY, UNIT_BY_WORD, VAGUE_SHARE, type UnitDef } from './lexicon';
import { fold } from './normalize';
import type { ParsedItem, TextFood, TextRules, UnitKey } from './types';

/**
 * Step 4: turns a quantity into the food's base unit (g, or ml for drinks), always for
 * that food: its learned rules first, then its own serving, piece or pack, then
 * household averages for its category.
 */

export const portionContext = (f: TextFood): PortionContext => ({
  basis: f.basis,
  servingAmount: f.servingSize,
  servingLabel: f.servingLabel,
  pieceGrams: f.pieceWeight,
  packageAmount: f.packageSize,
  density: f.density,
});

const fromGrams = (f: TextFood, g: number) => toBaseQuantity(g, 'g', portionContext(f))?.baseQuantity ?? g;
const fromMl = (f: TextFood, ml: number) => toBaseQuantity(ml, 'ml', portionContext(f))?.baseQuantity ?? ml;
const pieceBase = (f: TextFood) => (f.pieceWeight && f.pieceWeight > 0 ? fromGrams(f, f.pieceWeight) : null);
const isBeer = (f: TextFood) => /\bbirr/.test(fold(f.name));
/** Cured meats are sliced thin; fresh meat slices are a cut. */
const isCured = (f: TextFood) => f.category === 'meat' && (f.servingSize ?? 999) <= 60;
const labelWord = (f: TextFood) => (f.servingLabel ? fold(f.servingLabel).split(/\s+/)[0]! : null);

/** The food's usual portion without the user's habits: serving, else pieces, else 100. */
export function typicalPortion(f: TextFood): number {
  if (f.servingSize && f.servingSize > 0) return f.servingSize;
  const piece = pieceBase(f);
  if (piece && f.pieceWeight) {
    let target = PIECE_PORTION_GRAMS[f.category] ?? 100;
    const name = fold(f.name);
    if (f.category === 'fruit' && (/secc/.test(name) || f.pieceWeight < 15)) target = 30;
    if ((f.category === 'vegetables' || f.category === 'condiments') && f.pieceWeight < 10) target = f.pieceWeight;
    const n = Math.min(12, Math.max(1, Math.round(target / f.pieceWeight)));
    return n * piece;
  }
  return 100;
}

/** Usual portion for the user: learned rule, then habit (logged at least twice), then typical. */
export function usualPortion(f: TextFood, rules: TextRules): number {
  const learned = rules.portion.get(f.id);
  if (learned && learned > 0) return learned;
  if (f.useCount >= 2 && f.lastBaseAmount && f.lastBaseAmount > 0) return f.lastBaseAmount;
  return typicalPortion(f);
}

/** A condiment's "q.b." or "un filo": half its spoon, else 5 g. */
function condimentAmount(f: TextFood): number {
  const label = labelWord(f);
  if (f.servingSize && (f.category === 'condiments' || label === 'cucchiaio' || label === 'cucchiaino' || label === 'noce')) {
    return f.servingSize * 0.5;
  }
  return fromGrams(f, 5);
}

interface UnitSize {
  amount: number;
  /** True when no food-specific size was known and a category average was used. */
  generic: boolean;
}

/** Size of one unit of this food, in its base unit. */
export function unitSize(unit: UnitKey, f: TextFood, rules: TextRules): UnitSize {
  const learned = rules.unit.get(`${unit}|${f.id}`);
  if (learned && learned > 0) return { amount: learned, generic: false };
  const def = UNIT_BY_KEY.get(unit)!;
  if (def.of) {
    const base = unitSize(def.of.unit, f, rules);
    return { amount: base.amount * def.of.share, generic: base.generic };
  }
  if (def.mass) return { amount: fromGrams(f, def.mass), generic: !def.explicit };
  const name = fold(f.name);
  for (const o of def.byName ?? []) if (o.pattern.test(name)) return { amount: fromMl(f, o.amount), generic: false };

  // The food's own serving when its label is this unit ("scatoletta" of tuna = 52 g).
  const label = labelWord(f);
  if (f.servingSize && label) {
    const labelUnit = UNIT_BY_WORD.get(label);
    if (labelUnit?.key === unit || def.labels?.includes(label)) return { amount: f.servingSize, generic: false };
  }
  if (def.package && f.packageSize && f.packageSize > 0) return { amount: f.packageSize, generic: false };
  if (unit === 'spicchio') {
    const p = pieceBase(f);
    if (p && f.pieceWeight! < 20) return { amount: p, generic: false };
    if (p) return { amount: p / 10, generic: true };
  }
  if (def.piece) {
    const p = pieceBase(f);
    if (p) return { amount: p, generic: false };
  }
  if (def.container && f.servingSize && f.servingSize > 0) {
    // "un piatto" of a food served by the spoonful is a plate, not a spoon.
    if (unit !== 'piatto' || f.servingSize >= 150) return { amount: f.servingSize, generic: false };
  }
  if ((unit === 'fetta' || unit === 'fettina') && f.category === 'meat') {
    return { amount: fromGrams(f, isCured(f) ? (unit === 'fetta' ? 15 : 10) : 100), generic: true };
  }
  if (unit === 'bustina' && f.category === 'beverages' && f.servingSize) return { amount: f.servingSize, generic: true };
  if (def.volume && (f.basis === '100ml' || (f.density && f.density > 0))) return { amount: fromMl(f, def.volume), generic: false };
  const byCat = def.byCategory?.[f.category];
  if (byCat != null) return { amount: fromGrams(f, byCat), generic: true };
  if (def.fallback != null) return { amount: fromGrams(f, def.fallback), generic: true };
  if (def.volume) return { amount: fromMl(f, def.volume), generic: true };
  return { amount: typicalPortion(f), generic: true };
}

export interface Amount {
  amount: number;
  estimated: boolean;
  portion: number;
}

const unitDef = (key: UnitKey | null): UnitDef | undefined => (key ? UNIT_BY_KEY.get(key) : undefined);

export function resolveAmount(item: ParsedItem, f: TextFood, rules: TextRules): Amount {
  const portion = usualPortion(f, rules);
  const def = unitDef(item.unit);
  const size = item.size || 1;

  // Exact measures: "200 g", "mezzo litro", "un etto e mezzo".
  if (def?.explicit) {
    const n = item.count ?? 1;
    const amount = def.mass != null ? fromGrams(f, n * def.mass) : fromMl(f, n * (def.volume ?? 1));
    return { amount, estimated: item.approximate, portion };
  }

  // Household units: "due cucchiai", "una scatoletta", "mezzo pacco".
  if (def && item.unit) {
    const per = unitSize(item.unit, f, rules);
    const n = item.count ?? 1;
    return { amount: n * per.amount * size, estimated: per.generic || item.approximate, portion };
  }

  // Vague words: "un po'", "qualche", "un filo", "abbondante".
  if (item.vague) {
    const learned = rules.vague.get(`${item.vague}|${f.id}`);
    if (learned && learned > 0) return { amount: learned * size, estimated: true, portion };
    let amount: number;
    switch (item.vague) {
      case 'qualche': {
        const p = pieceBase(f);
        amount = p ? (f.pieceWeight! < 3 ? 6 : 3) * p : VAGUE_SHARE.qualche * portion;
        break;
      }
      case 'qb':
        amount = condimentAmount(f);
        break;
      case 'pizzico':
        amount = fromGrams(f, 1);
        break;
      case 'spolverata':
        amount = fromGrams(f, 5);
        break;
      case 'goccio':
        amount = f.category === 'condiments' ? condimentAmount(f) : fromMl(f, 20);
        break;
      default:
        amount = VAGUE_SHARE[item.vague] * portion;
    }
    return { amount: amount * size, estimated: true, portion };
  }

  // Drinks served by size: "una birra media".
  if (item.sizeWord && isBeer(f) && BEER_SIZES[item.sizeWord]) {
    return { amount: (item.count ?? 1) * fromMl(f, BEER_SIZES[item.sizeWord]!), estimated: false, portion };
  }

  // A count without a unit: pieces, else servings ("due uova", "una pizza").
  if (item.count != null) {
    const learnedPiece = rules.unit.get(`pezzo|${f.id}`);
    const piece = learnedPiece && learnedPiece > 0 ? learnedPiece : pieceBase(f);
    if (piece) return { amount: item.count * piece * size, estimated: item.approximate, portion };
    if (f.servingSize && f.servingSize > 0) {
      const natural = NATURAL_LABELS.has(labelWord(f) ?? '');
      return { amount: item.count * f.servingSize * size, estimated: !natural || item.approximate, portion };
    }
    return { amount: item.count * portion * size, estimated: true, portion };
  }

  // Nothing said: the usual portion.
  return { amount: portion * size, estimated: true, portion };
}

/** Water: glasses by default. */
export function waterAmount(item: ParsedItem): number {
  const def = unitDef(item.unit);
  const n = item.count ?? 1;
  if (def?.explicit && def.volume) return n * def.volume;
  if (def?.explicit && def.mass) return n * def.mass;
  if (item.unit === 'bottiglia') return n * 500;
  if (item.unit === 'bottiglietta') return n * 500;
  if (def?.volume) return n * def.volume;
  if (item.vague) return 200 * (VAGUE_SHARE[item.vague] || 1);
  return n * 200;
}
