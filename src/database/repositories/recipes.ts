import { asc, desc, eq } from 'drizzle-orm';
import type { MealType, NutrientValues, NutritionBasis, PortionContext, PortionUnit, ValueSources, EntrySource } from '@/types/domain';
import { computeRecipeNutrition, type RecipeNutrition } from '@/services/nutrition/recipes';
import { toBaseQuantity } from '@/services/nutrition/portions';
import { AppError } from '@/utils/errors';
import { newId } from '@/utils/id';
import { buildSearchText } from '@/utils/text';
import { emitChange } from '../events';
import { nutrientColumnsFrom, parseJson, toJson } from '../mappers';
import * as s from '../schema';
import type { AppDatabase } from '../types';
import type { DiaryRepository, NewEntryInput } from './diary';
import { tombstone } from './shared';

export interface IngredientInput {
  foodId: string | null;
  name: string;
  amount: number;
  unit: PortionUnit;
  per100: NutrientValues;
  basis: NutritionBasis;
  portionContext: PortionContext;
}

export interface RecipeInput {
  name: string;
  servings: number;
  finalWeightG?: number | null;
  instructions?: string | null;
  photoUri?: string | null;
  notes?: string | null;
  ingredients: IngredientInput[];
}

export interface RecipeDetail extends Omit<RecipeInput, 'ingredients'> {
  id: string;
  foodId: string | null;
  ingredients: (IngredientInput & { id: string; baseQuantity: number })[];
  nutrition: RecipeNutrition;
  updatedAt: number;
}

const gramsOf = (i: IngredientInput, baseQuantity: number): number =>
  i.basis === '100ml' ? baseQuantity * (i.portionContext.density ?? 1) : baseQuantity;

export function createRecipesRepository(db: AppDatabase) {
  const resolve = (i: IngredientInput): number => {
    const conv = toBaseQuantity(i.amount, i.unit, i.portionContext);
    if (!conv) throw new AppError('validation', `Unit ${i.unit} not available for ${i.name}`);
    return conv.baseQuantity;
  };

  const repo = {
    list() {
      return db.select().from(s.recipes).orderBy(desc(s.recipes.updatedAt)).all();
    },

    get(id: string): RecipeDetail | null {
      const r = db.select().from(s.recipes).where(eq(s.recipes.id, id)).get();
      if (!r) return null;
      const ingredients = db
        .select()
        .from(s.recipeIngredients)
        .where(eq(s.recipeIngredients.recipeId, id))
        .orderBy(asc(s.recipeIngredients.position))
        .all()
        .map((i) => ({
          id: i.id,
          foodId: i.foodId,
          name: i.name,
          amount: i.amount,
          unit: i.unit as PortionUnit,
          baseQuantity: i.baseQuantity,
          per100: parseJson<NutrientValues>(i.per100, {}),
          basis: i.basis as NutritionBasis,
          portionContext: parseJson<PortionContext>(i.portionContext, { basis: i.basis as NutritionBasis }),
        }));
      const nutrition = computeRecipeNutrition(
        ingredients.map((i) => ({ per100: i.per100, baseQuantity: i.baseQuantity, grams: gramsOf(i, i.baseQuantity) })),
        r.servings,
        r.finalWeightG,
      );
      return {
        id: r.id,
        name: r.name,
        servings: r.servings,
        finalWeightG: r.finalWeightG,
        instructions: r.instructions,
        photoUri: r.photoUri,
        notes: r.notes,
        foodId: r.foodId,
        ingredients,
        nutrition,
        updatedAt: r.updatedAt,
      };
    },

    /** Preview without saving (used live in the editor). */
    preview(input: RecipeInput): RecipeNutrition {
      return computeRecipeNutrition(
        input.ingredients.map((i) => {
          const q = toBaseQuantity(i.amount, i.unit, i.portionContext)?.baseQuantity ?? 0;
          return { per100: i.per100, baseQuantity: q, grams: gramsOf(i, q) };
        }),
        input.servings,
        input.finalWeightG,
      );
    },

    /**
     * Saves a recipe and keeps a linked food (source 'recipe') with its per-100 g values,
     * so the recipe can be searched and logged like any food (by grams or by servings).
     */
    save(input: RecipeInput, id?: string): string {
      if (!input.name.trim()) throw new AppError('validation', 'Recipe name required');
      if (input.ingredients.length === 0) throw new AppError('validation', 'At least one ingredient');
      const recipeId = id ?? newId();
      const ts = Date.now();
      const resolved = input.ingredients.map((i) => ({ ...i, baseQuantity: resolve(i) }));
      const nutrition = computeRecipeNutrition(
        resolved.map((i) => ({ per100: i.per100, baseQuantity: i.baseQuantity, grams: gramsOf(i, i.baseQuantity) })),
        input.servings,
        input.finalWeightG,
      );
      const servingSize = nutrition.weightBasisG / nutrition.servings;
      const valueSources: ValueSources = Object.fromEntries(
        Object.entries(nutrition.per100g)
          .filter(([, v]) => v != null)
          .map(([k]) => [k, 'calculated']),
      );

      db.transaction((tx) => {
        const existing = id ? tx.select().from(s.recipes).where(eq(s.recipes.id, id)).get() : undefined;
        let foodId = existing?.foodId ?? null;
        const foodValues = {
          name: input.name.trim(),
          category: 'ready_meals',
          referenceAmount: 100,
          referenceUnit: 'g',
          servingSize,
          servingUnit: 'g',
          servingLabel: null,
          source: 'recipe',
          isUserCreated: true,
          isVerified: false,
          isEstimated: false,
          searchText: buildSearchText(input.name),
          imageUri: input.photoUri ?? null,
          recipeId,
          updatedAt: ts,
        };
        if (foodId) {
          tx.update(s.foods).set(foodValues).where(eq(s.foods.id, foodId)).run();
        } else {
          foodId = newId();
          tx.insert(s.foods).values({ id: foodId, ...foodValues, createdAt: ts }).run();
        }
        const nutritionRow = { basis: '100g', ...nutrientColumnsFrom(nutrition.per100g), valueSources: toJson(valueSources), updatedAt: ts };
        tx.insert(s.foodNutrition)
          .values({ foodId, ...nutritionRow })
          .onConflictDoUpdate({ target: s.foodNutrition.foodId, set: nutritionRow })
          .run();

        const recipeValues = {
          name: input.name.trim(),
          servings: nutrition.servings,
          finalWeightG: input.finalWeightG ?? null,
          instructions: input.instructions ?? null,
          photoUri: input.photoUri ?? null,
          notes: input.notes ?? null,
          foodId,
          updatedAt: ts,
        };
        if (existing) tx.update(s.recipes).set(recipeValues).where(eq(s.recipes.id, recipeId)).run();
        else tx.insert(s.recipes).values({ id: recipeId, ...recipeValues, createdAt: ts }).run();

        tx.delete(s.recipeIngredients).where(eq(s.recipeIngredients.recipeId, recipeId)).run();
        resolved.forEach((i, position) => {
          tx.insert(s.recipeIngredients)
            .values({
              id: newId(),
              recipeId,
              foodId: i.foodId,
              name: i.name,
              amount: i.amount,
              unit: i.unit,
              baseQuantity: i.baseQuantity,
              per100: JSON.stringify(i.per100),
              basis: i.basis,
              portionContext: toJson(i.portionContext),
              position,
            })
            .run();
        });
      });
      emitChange(['recipes', 'foods']);
      return recipeId;
    },

    delete(id: string): void {
      const r = db.select().from(s.recipes).where(eq(s.recipes.id, id)).get();
      if (!r) return;
      db.transaction((tx) => {
        tx.delete(s.recipes).where(eq(s.recipes.id, id)).run();
        if (r.foodId) tx.delete(s.foods).where(eq(s.foods.id, r.foodId)).run();
        tombstone(tx, 'recipes', id);
      });
      emitChange(['recipes', 'foods']);
    },
  };
  return repo;
}

export interface TemplateItemInput {
  foodId: string | null;
  recipeId?: string | null;
  name: string;
  brand?: string | null;
  amount: number;
  unit: PortionUnit;
  per100: NutrientValues;
  basis: NutritionBasis;
  portionContext: PortionContext;
  dataSource: EntrySource;
  valueSources?: ValueSources;
  isEstimated?: boolean;
}

export function createTemplatesRepository(db: AppDatabase, diary: DiaryRepository) {
  const loadItems = (templateId: string) =>
    db
      .select()
      .from(s.mealTemplateItems)
      .where(eq(s.mealTemplateItems.templateId, templateId))
      .orderBy(asc(s.mealTemplateItems.position))
      .all();

  const repo = {
    list() {
      const templates = db.select().from(s.mealTemplates).orderBy(desc(s.mealTemplates.useCount), desc(s.mealTemplates.updatedAt)).all();
      return templates.map((t) => {
        const items = loadItems(t.id);
        const kcal = items.reduce((acc, i) => acc + (i.energyKcalCache ?? 0), 0);
        return { ...t, itemCount: items.length, energyKcal: kcal, itemNames: items.map((i) => i.name) };
      });
    },

    items(templateId: string): TemplateItemInput[] {
      return loadItems(templateId).map((i) => ({
        foodId: i.foodId,
        recipeId: i.recipeId,
        name: i.name,
        brand: i.brand,
        amount: i.amount,
        unit: i.unit as PortionUnit,
        per100: parseJson<NutrientValues>(i.per100, {}),
        basis: i.basis as NutritionBasis,
        portionContext: parseJson<PortionContext>(i.portionContext, { basis: i.basis as NutritionBasis }),
        dataSource: i.dataSource as EntrySource,
        valueSources: parseJson<ValueSources>(i.valueSources, {}),
        isEstimated: i.isEstimated,
      }));
    },

    create(name: string, mealType: MealType | null, items: TemplateItemInput[]): string {
      if (!name.trim()) throw new AppError('validation', 'Template name required');
      if (items.length === 0) throw new AppError('validation', 'Template needs items');
      const id = newId();
      const ts = Date.now();
      db.transaction((tx) => {
        tx.insert(s.mealTemplates).values({ id, name: name.trim(), mealType, createdAt: ts, updatedAt: ts }).run();
        items.forEach((i, position) => {
          const base = toBaseQuantity(i.amount, i.unit, i.portionContext)?.baseQuantity ?? 0;
          tx.insert(s.mealTemplateItems)
            .values({
              id: newId(),
              templateId: id,
              foodId: i.foodId,
              recipeId: i.recipeId ?? null,
              name: i.name,
              brand: i.brand ?? null,
              amount: i.amount,
              unit: i.unit,
              baseQuantity: base,
              per100: JSON.stringify(i.per100),
              basis: i.basis,
              portionContext: toJson(i.portionContext),
              dataSource: i.dataSource,
              valueSources: toJson(i.valueSources ?? {}),
              isEstimated: i.isEstimated ?? false,
              energyKcalCache: i.per100.energyKcal != null ? (i.per100.energyKcal * base) / 100 : null,
              position,
            })
            .run();
        });
      });
      emitChange(['templates']);
      return id;
    },

    createFromMeal(name: string, date: string, mealType: MealType): string {
      const meal = diary.getDay(date).meals.find((m) => m.type === mealType);
      const items: TemplateItemInput[] = (meal?.entries ?? []).map((e) => ({
        foodId: e.foodId,
        recipeId: e.recipeId,
        name: e.name,
        brand: e.brand,
        amount: e.amount,
        unit: e.unit,
        per100: e.per100,
        basis: e.basis,
        portionContext: e.portionContext,
        dataSource: e.dataSource,
        valueSources: e.valueSources,
        isEstimated: e.isEstimated,
      }));
      return repo.create(name, mealType, items);
    },

    /** Logs every item of a template into a meal with one tap. */
    apply(templateId: string, date: string, mealType: MealType): string[] {
      const items = repo.items(templateId);
      const inputs: NewEntryInput[] = items.map((i) => ({ ...i, date, mealType }));
      const ids = diary.addEntries(inputs);
      db.update(s.mealTemplates)
        .set({ useCount: (db.select().from(s.mealTemplates).where(eq(s.mealTemplates.id, templateId)).get()?.useCount ?? 0) + 1, lastUsedAt: Date.now() })
        .where(eq(s.mealTemplates.id, templateId))
        .run();
      emitChange(['templates']);
      return ids;
    },

    rename(id: string, name: string): void {
      db.update(s.mealTemplates).set({ name: name.trim(), updatedAt: Date.now() }).where(eq(s.mealTemplates.id, id)).run();
      emitChange(['templates']);
    },

    delete(id: string): void {
      db.transaction((tx) => {
        tx.delete(s.mealTemplates).where(eq(s.mealTemplates.id, id)).run();
        tombstone(tx, 'meal_templates', id);
      });
      emitChange(['templates']);
    },
  };
  return repo;
}

export type RecipesRepository = ReturnType<typeof createRecipesRepository>;
export type TemplatesRepository = ReturnType<typeof createTemplatesRepository>;
