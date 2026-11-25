import {
  NUTRIENT_KEYS,
  type Food,
  type FoodCategory,
  type FoodSource,
  type MealEntry,
  type MealType,
  type NutrientValues,
  type NutritionBasis,
  type PortionContext,
  type PortionUnit,
  type ValueSources,
  type EntrySource,
} from '@/types/domain';
import type * as schema from './schema';

export function parseJson<T>(value: string | null | undefined, fallback: T): T {
  if (!value) return fallback;
  try {
    const parsed = JSON.parse(value) as T;
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

export const toJson = (value: unknown): string | null =>
  value == null ? null : JSON.stringify(value);

type NutrientRow = Partial<Record<(typeof NUTRIENT_KEYS)[number], number | null>>;

export function nutrientsFromRow(row: NutrientRow): NutrientValues {
  const out: NutrientValues = {};
  for (const k of NUTRIENT_KEYS) out[k] = row[k] ?? null;
  return out;
}

export function nutrientColumnsFrom(values: NutrientValues): Required<NutrientRow> {
  const out = {} as Required<NutrientRow>;
  for (const k of NUTRIENT_KEYS) {
    const v = values[k];
    out[k] = typeof v === 'number' && Number.isFinite(v) ? v : null;
  }
  return out;
}

export type FoodRow = typeof schema.foods.$inferSelect;
export type FoodNutritionRow = typeof schema.foodNutrition.$inferSelect;
export type MealRow = typeof schema.meals.$inferSelect;
export type EntryRow = typeof schema.mealEntries.$inferSelect;

export function mapFood(
  f: FoodRow,
  n: FoodNutritionRow | null,
  extras: { barcodes?: string[]; isFavorite?: boolean } = {},
): Food {
  return {
    id: f.id,
    name: f.name,
    altName: f.altName,
    brand: f.brand,
    category: f.category as FoodCategory,
    description: f.description,
    referenceAmount: f.referenceAmount,
    referenceUnit: f.referenceUnit as 'g' | 'ml',
    servingSize: f.servingSize,
    servingUnit: f.servingUnit,
    servingLabel: f.servingLabel,
    packageSize: f.packageSize,
    pieceWeight: f.pieceWeight,
    density: f.density,
    ingredientsText: f.ingredientsText,
    allergens: parseJson<string[]>(f.allergens, []),
    additives: parseJson<string[]>(f.additives, []),
    imageUri: f.imageUri,
    source: f.source as FoodSource,
    sourceRef: f.sourceRef,
    isVerified: f.isVerified,
    isEstimated: f.isEstimated,
    isUserCreated: f.isUserCreated,
    recipeId: f.recipeId,
    createdAt: f.createdAt,
    updatedAt: f.updatedAt,
    basis: (n?.basis as NutritionBasis) ?? '100g',
    nutrients: n ? nutrientsFromRow(n) : {},
    valueSources: parseJson<ValueSources>(n?.valueSources, {}),
    barcodes: extras.barcodes ?? [],
    isFavorite: extras.isFavorite ?? false,
  };
}

export function portionContextOf(food: Pick<Food, 'basis' | 'servingSize' | 'servingLabel' | 'pieceWeight' | 'packageSize' | 'density'>): PortionContext {
  return {
    basis: food.basis,
    servingAmount: food.servingSize,
    servingLabel: food.servingLabel,
    pieceGrams: food.pieceWeight,
    packageAmount: food.packageSize,
    density: food.density,
  };
}

export function mapEntry(e: EntryRow, meal: Pick<MealRow, 'date' | 'type'>): MealEntry {
  return {
    id: e.id,
    mealId: e.mealId,
    mealType: meal.type as MealType,
    date: meal.date,
    foodId: e.foodId,
    recipeId: e.recipeId,
    name: e.name,
    brand: e.brand,
    amount: e.amount,
    unit: e.unit as PortionUnit,
    baseQuantity: e.baseQuantity,
    basis: e.basis as NutritionBasis,
    per100: parseJson<NutrientValues>(e.per100, {}),
    portionContext: parseJson<PortionContext>(e.portionContext, { basis: e.basis as NutritionBasis }),
    nutrients: nutrientsFromRow(e),
    dataSource: e.dataSource as EntrySource,
    valueSources: parseJson<ValueSources>(e.valueSources, {}),
    isEstimated: e.isEstimated,
    confidence: e.confidence,
    photoUri: e.photoUri,
    time: e.time,
    notes: e.notes,
    position: e.position,
    createdAt: e.createdAt,
    updatedAt: e.updatedAt,
  };
}
