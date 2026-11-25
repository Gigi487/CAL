import type { NutrientValues } from '@/types/domain';
import { roundTo, scaleNutrients, sumNutrients } from './calc';

export interface RecipeIngredientInput {
  per100: NutrientValues;
  /** Quantity in the ingredient's basis unit (g or ml). */
  baseQuantity: number;
  /** Mass of this ingredient in grams (equal to baseQuantity for solids). */
  grams: number;
}

export interface RecipeNutrition {
  total: NutrientValues;
  perServing: NutrientValues;
  per100g: NutrientValues;
  /** Weight used for the per-100 g figure (final cooked weight if known, raw sum otherwise). */
  weightBasisG: number;
  rawWeightG: number;
  servings: number;
}

/**
 * Recipe totals from its ingredients.
 * - total: sum of each ingredient scaled to its quantity
 * - per serving: total / servings
 * - per 100 g: total x 100 / final weight. When the cooked weight is known it is used,
 *   because cooking changes water content (pasta gains weight, a roast loses it).
 */
export function computeRecipeNutrition(
  ingredients: readonly RecipeIngredientInput[],
  servings: number,
  finalWeightG?: number | null,
): RecipeNutrition {
  const scaled = ingredients.map((i) => scaleNutrients(i.per100, i.baseQuantity, 100));
  const total = sumNutrients(scaled);
  const rawWeightG = roundTo(
    ingredients.reduce((acc, i) => acc + (Number.isFinite(i.grams) ? i.grams : 0), 0),
    1,
  );
  const safeServings = servings > 0 ? servings : 1;
  const weightBasisG = finalWeightG && finalWeightG > 0 ? finalWeightG : rawWeightG;
  return {
    total,
    perServing: scaleNutrients(total, 1, safeServings),
    per100g: weightBasisG > 0 ? scaleNutrients(total, 100, weightBasisG) : {},
    weightBasisG,
    rawWeightG,
    servings: safeServings,
  };
}
