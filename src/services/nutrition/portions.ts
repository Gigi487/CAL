import type { NutrientValues, PortionContext, PortionUnit } from '@/types/domain';
import { scaleNutrients } from './calc';

/** Fixed kitchen measures (metric). */
export const MEASURES_ML = { tbsp: 15, tsp: 5, cup: 240 } as const;
export const GRAMS_PER_OZ = 28.349523125;
export const GRAMS_PER_LB = 453.59237;

export interface Conversion {
  /** Quantity in the basis unit of the food (g for 100g, ml for 100ml). */
  baseQuantity: number;
  /** True when a density of 1 g/ml was assumed to cross between mass and volume. */
  approximate: boolean;
}

/** Units that make sense for a food, in the order they are offered. */
export function availableUnits(ctx: PortionContext): PortionUnit[] {
  const units: PortionUnit[] = ctx.basis === '100ml' ? ['ml', 'g'] : ['g'];
  if (ctx.servingAmount && ctx.servingAmount > 0) units.push('serving');
  if (ctx.pieceGrams && ctx.pieceGrams > 0) units.push('piece');
  if (ctx.packageAmount && ctx.packageAmount > 0) units.push('package');
  if (ctx.basis === '100g') units.push('ml');
  units.push('tbsp', 'tsp');
  return units;
}

/**
 * Converts `amount` of `unit` to the basis quantity of a food.
 * Returns null when the unit cannot be resolved (e.g. "piece" without a piece weight).
 */
export function toBaseQuantity(amount: number, unit: PortionUnit, ctx: PortionContext): Conversion | null {
  if (!Number.isFinite(amount) || amount < 0) return null;
  const density = ctx.density && ctx.density > 0 ? ctx.density : null;
  const g2ml = (grams: number) => (density ? grams / density : grams);
  const ml2g = (ml: number) => (density ? ml * density : ml);
  const massToBase = (grams: number): Conversion =>
    ctx.basis === '100g'
      ? { baseQuantity: grams, approximate: false }
      : { baseQuantity: g2ml(grams), approximate: density == null };
  const volumeToBase = (ml: number): Conversion =>
    ctx.basis === '100ml'
      ? { baseQuantity: ml, approximate: false }
      : { baseQuantity: ml2g(ml), approximate: density == null };

  switch (unit) {
    case 'g':
      return massToBase(amount);
    case 'kg':
      return massToBase(amount * 1000);
    case 'oz':
      return massToBase(amount * GRAMS_PER_OZ);
    case 'ml':
      return volumeToBase(amount);
    case 'l':
      return volumeToBase(amount * 1000);
    case 'tbsp':
      return volumeToBase(amount * MEASURES_ML.tbsp);
    case 'tsp':
      return volumeToBase(amount * MEASURES_ML.tsp);
    case 'cup':
      return volumeToBase(amount * MEASURES_ML.cup);
    case 'serving':
      return ctx.servingAmount && ctx.servingAmount > 0
        ? { baseQuantity: amount * ctx.servingAmount, approximate: false }
        : null;
    case 'package':
      return ctx.packageAmount && ctx.packageAmount > 0
        ? { baseQuantity: amount * ctx.packageAmount, approximate: false }
        : null;
    case 'piece':
      return ctx.pieceGrams && ctx.pieceGrams > 0 ? massToBase(amount * ctx.pieceGrams) : null;
    default:
      return null;
  }
}

/** Inverse of toBaseQuantity: how many `unit` correspond to a basis quantity. */
export function fromBaseQuantity(baseQuantity: number, unit: PortionUnit, ctx: PortionContext): number | null {
  const one = toBaseQuantity(1, unit, ctx);
  if (!one || !(one.baseQuantity > 0)) return null;
  return baseQuantity / one.baseQuantity;
}

/** Re-expresses a quantity in a different unit, keeping the same amount of food. */
export function convertAmount(
  amount: number,
  from: PortionUnit,
  to: PortionUnit,
  ctx: PortionContext,
): number | null {
  const base = toBaseQuantity(amount, from, ctx);
  if (!base) return null;
  return fromBaseQuantity(base.baseQuantity, to, ctx);
}

export interface PortionResult {
  baseQuantity: number;
  approximate: boolean;
  nutrients: NutrientValues;
}

/** One call from (per-100 values, amount, unit) to consumed nutrients. */
export function computePortion(
  per100: NutrientValues,
  amount: number,
  unit: PortionUnit,
  ctx: PortionContext,
): PortionResult | null {
  const conv = toBaseQuantity(amount, unit, ctx);
  if (!conv) return null;
  return {
    baseQuantity: conv.baseQuantity,
    approximate: conv.approximate,
    nutrients: scaleNutrients(per100, conv.baseQuantity, 100),
  };
}

/** Sensible default quantity when a food is picked: last used, else a serving, else 100. */
export function defaultPortion(
  ctx: PortionContext,
  last?: { amount: number | null; unit: string | null } | null,
): { amount: number; unit: PortionUnit } {
  if (last?.amount && last.unit && toBaseQuantity(last.amount, last.unit as PortionUnit, ctx)) {
    return { amount: last.amount, unit: last.unit as PortionUnit };
  }
  if (ctx.pieceGrams && ctx.pieceGrams > 0) return { amount: 1, unit: 'piece' };
  if (ctx.servingAmount && ctx.servingAmount > 0) return { amount: 1, unit: 'serving' };
  return { amount: 100, unit: ctx.basis === '100ml' ? 'ml' : 'g' };
}

export const kgToLb = (kg: number): number => (kg * 1000) / GRAMS_PER_LB;
export const lbToKg = (lb: number): number => (lb * GRAMS_PER_LB) / 1000;
