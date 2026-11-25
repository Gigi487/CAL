import { router } from 'expo-router';
import { repos } from '@/database/client';
import type { NewEntryInput } from '@/database/repositories';
import { t } from '@/i18n';
import { storePhoto } from '@/services/images';
import { useAppStore } from '@/stores/app';
import { toast } from '@/stores/toast';
import type { EntrySource, FoodCategory, FoodSource, MealType, NutrientValues, NutritionBasis, PortionContext, PortionUnit, ValueSources } from '@/types/domain';
import { logError } from '@/utils/errors';

export interface ScannedFoodInput {
  name: string;
  brand?: string | null;
  description?: string | null;
  category?: FoodCategory;
  per100: NutrientValues;
  sources: ValueSources;
  basis: NutritionBasis;
  ctx: PortionContext;
  amount: number;
  unit: PortionUnit;
  date: string;
  meal: MealType;
  dataSource: EntrySource;
  isEstimated: boolean;
  confidence?: number | null;
  saveAsFood: boolean;
  foodSource: FoodSource;
  barcode?: string | null;
  ingredientsText?: string | null;
  allergens?: string[];
  additives?: string[];
  photoUri?: string | null;
  existingFoodId?: string | null;
  notes?: string | null;
}

/** Keeps the photo only when the user allows it (Profile > Keep meal photos). */
export async function keepPhoto(uri: string | null | undefined): Promise<string | null> {
  if (!uri || !useAppStore.getState().settings?.saveFoodPhotos) return null;
  try {
    return await storePhoto(uri);
  } catch (e) {
    logError('photo', e);
    return null;
  }
}

/** Optionally saves the food, logs the entry, returns to Home and offers Undo. */
export async function saveScannedFood(input: ScannedFoodInput): Promise<void> {
  const photo = await keepPhoto(input.photoUri);
  let foodId = input.existingFoodId ?? null;
  if (input.saveAsFood && !foodId) {
    foodId = repos.foods.create({
      name: input.name,
      brand: input.brand ?? null,
      description: input.description ?? null,
      category: input.category ?? 'other',
      basis: input.basis,
      nutrients: input.per100,
      valueSources: input.sources,
      servingSize: input.ctx.servingAmount ?? null,
      servingUnit: input.ctx.servingAmount ? (input.basis === '100ml' ? 'ml' : 'g') : null,
      servingLabel: input.ctx.servingLabel ?? null,
      packageSize: input.ctx.packageAmount ?? null,
      pieceWeight: input.ctx.pieceGrams ?? null,
      density: input.ctx.density ?? null,
      ingredientsText: input.ingredientsText ?? null,
      allergens: input.allergens ?? [],
      additives: input.additives ?? [],
      imageUri: photo,
      source: input.foodSource,
      isEstimated: input.isEstimated,
      isUserCreated: true,
      barcodes: input.barcode ? [input.barcode] : [],
    });
  }
  const entry: NewEntryInput = {
    date: input.date,
    mealType: input.meal,
    foodId,
    name: input.name,
    brand: input.brand ?? null,
    amount: input.amount,
    unit: input.unit,
    per100: input.per100,
    basis: input.basis,
    portionContext: input.ctx,
    dataSource: input.dataSource,
    valueSources: input.sources,
    isEstimated: input.isEstimated,
    confidence: input.confidence ?? null,
    photoUri: photo,
    notes: input.notes ?? null,
  };
  const id = repos.diary.addEntry(entry);
  finishAndShow(input.date, [id], input.meal);
}

export function saveManyEntries(entries: NewEntryInput[], date: string, meal: MealType) {
  const ids = repos.diary.addEntries(entries);
  finishAndShow(date, ids, meal);
}

function finishAndShow(date: string, ids: string[], meal: MealType) {
  useAppStore.getState().setDate(date);
  router.dismissTo('/');
  toast(t('review.added', { meal: t(`meals.${meal}`) }), {
    label: t('common.undo'),
    onPress: () => ids.forEach((i) => repos.diary.deleteEntry(i)),
  });
}
