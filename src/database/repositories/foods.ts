import { and, desc, eq, inArray, like, sql } from 'drizzle-orm';
import {
  PORTION_UNITS,
  type Food,
  type FoodCategory,
  type FoodSource,
  type MealType,
  type NutrientValues,
  type NutritionBasis,
  type PortionUnit,
  type ValueSources,
} from '@/types/domain';
import type { TextFood } from '@/services/meal-text/types';
import { toBaseQuantity } from '@/services/nutrition/portions';
import { newId } from '@/utils/id';
import { buildSearchText, normalizeSearch } from '@/utils/text';
import { emitChange } from '../events';
import { mapFood, nutrientColumnsFrom, toJson } from '../mappers';
import * as s from '../schema';
import type { AppDatabase } from '../types';
import { tombstone } from './shared';

export interface FoodInput {
  name: string;
  altName?: string | null;
  brand?: string | null;
  category?: FoodCategory;
  description?: string | null;
  basis: NutritionBasis;
  nutrients: NutrientValues;
  valueSources?: ValueSources;
  servingSize?: number | null;
  servingUnit?: string | null;
  servingLabel?: string | null;
  packageSize?: number | null;
  pieceWeight?: number | null;
  density?: number | null;
  ingredientsText?: string | null;
  allergens?: string[];
  additives?: string[];
  imageUri?: string | null;
  source: FoodSource;
  sourceRef?: string | null;
  isVerified?: boolean;
  isEstimated?: boolean;
  isUserCreated?: boolean;
  barcodes?: string[];
  recipeId?: string | null;
}

export interface FoodSearchItem {
  food: Food;
  useCount: number;
  lastUsedAt: number | null;
  lastAmount: number | null;
  lastUnit: string | null;
  /** Lower is better. 0 frequent, 1 recent, 2 favourite, 3 database. */
  tier: number;
}

const RECENT_WINDOW_MS = 30 * 86_400_000;

export function createFoodsRepository(db: AppDatabase) {
  const loadFoods = (ids: string[]): Food[] => {
    if (ids.length === 0) return [];
    const rows = db
      .select()
      .from(s.foods)
      .leftJoin(s.foodNutrition, eq(s.foodNutrition.foodId, s.foods.id))
      .where(inArray(s.foods.id, ids))
      .all();
    const barcodes = db.select().from(s.foodBarcodes).where(inArray(s.foodBarcodes.foodId, ids)).all();
    const favs = new Set(
      db.select().from(s.favoriteFoods).where(inArray(s.favoriteFoods.foodId, ids)).all().map((f) => f.foodId),
    );
    const byId = new Map(
      rows.map((r) => [
        r.foods.id,
        mapFood(r.foods, r.food_nutrition, {
          barcodes: barcodes.filter((b) => b.foodId === r.foods.id).map((b) => b.barcode),
          isFavorite: favs.has(r.foods.id),
        }),
      ]),
    );
    return ids.map((id) => byId.get(id)).filter((f): f is Food => Boolean(f));
  };

  const writeFood = (id: string, input: FoodInput, isNew: boolean) => {
    const ts = Date.now();
    const base = {
      name: input.name.trim(),
      altName: input.altName ?? null,
      brand: input.brand?.trim() || null,
      category: input.category ?? 'other',
      description: input.description ?? null,
      referenceAmount: 100,
      referenceUnit: input.basis === '100ml' ? 'ml' : 'g',
      servingSize: input.servingSize ?? null,
      servingUnit: input.servingUnit ?? null,
      servingLabel: input.servingLabel ?? null,
      packageSize: input.packageSize ?? null,
      pieceWeight: input.pieceWeight ?? null,
      density: input.density ?? null,
      ingredientsText: input.ingredientsText ?? null,
      allergens: toJson(input.allergens ?? []),
      additives: toJson(input.additives ?? []),
      imageUri: input.imageUri ?? null,
      source: input.source,
      sourceRef: input.sourceRef ?? null,
      isVerified: input.isVerified ?? false,
      isEstimated: input.isEstimated ?? false,
      isUserCreated: input.isUserCreated ?? false,
      searchText: buildSearchText(input.name, input.brand, input.altName),
      recipeId: input.recipeId ?? null,
      updatedAt: ts,
    };
    db.transaction((tx) => {
      if (isNew) tx.insert(s.foods).values({ id, ...base, createdAt: ts }).run();
      else tx.update(s.foods).set(base).where(eq(s.foods.id, id)).run();

      const nutrition = {
        basis: input.basis,
        ...nutrientColumnsFrom(input.nutrients),
        valueSources: toJson(input.valueSources ?? {}),
        updatedAt: ts,
      };
      tx.insert(s.foodNutrition)
        .values({ foodId: id, ...nutrition })
        .onConflictDoUpdate({ target: s.foodNutrition.foodId, set: nutrition })
        .run();

      if (input.barcodes) {
        for (const code of input.barcodes) {
          tx.insert(s.foodBarcodes)
            .values({ barcode: code, foodId: id, createdAt: ts })
            .onConflictDoUpdate({ target: s.foodBarcodes.barcode, set: { foodId: id } })
            .run();
        }
      }
    });
  };

  return {
    getById(id: string): Food | null {
      return loadFoods([id])[0] ?? null;
    },

    getByIds: loadFoods,

    findByBarcode(barcode: string): Food | null {
      const row = db.select().from(s.foodBarcodes).where(eq(s.foodBarcodes.barcode, barcode)).get();
      return row ? (loadFoods([row.foodId])[0] ?? null) : null;
    },

    findBySourceRef(source: FoodSource, sourceRef: string): Food | null {
      const row = db
        .select({ id: s.foods.id })
        .from(s.foods)
        .where(and(eq(s.foods.source, source), eq(s.foods.sourceRef, sourceRef)))
        .get();
      return row ? (loadFoods([row.id])[0] ?? null) : null;
    },

    create(input: FoodInput): string {
      const id = newId();
      writeFood(id, input, true);
      emitChange(['foods']);
      return id;
    },

    update(id: string, input: FoodInput): void {
      writeFood(id, input, false);
      emitChange(['foods']);
    },

    /** Insert or refresh a food coming from an external database, keyed by source + ref. */
    upsertExternal(input: FoodInput & { sourceRef: string }): string {
      const existing = db
        .select({ id: s.foods.id })
        .from(s.foods)
        .where(and(eq(s.foods.source, input.source), eq(s.foods.sourceRef, input.sourceRef)))
        .get();
      const id = existing?.id ?? newId();
      writeFood(id, input, !existing);
      emitChange(['foods']);
      return id;
    },

    delete(id: string): void {
      db.transaction((tx) => {
        tx.delete(s.foods).where(eq(s.foods.id, id)).run();
        tombstone(tx, 'foods', id);
      });
      emitChange(['foods', 'favorites', 'usage']);
    },

    setFavorite(id: string, favorite: boolean): void {
      if (favorite) {
        db.insert(s.favoriteFoods).values({ foodId: id, createdAt: Date.now() }).onConflictDoNothing().run();
      } else {
        db.delete(s.favoriteFoods).where(eq(s.favoriteFoods.foodId, id)).run();
      }
      emitChange(['favorites']);
    },

    recordUsage(foodId: string, amount: number, unit: string, mealType: MealType): void {
      const ts = Date.now();
      db.insert(s.foodUsage)
        .values({ foodId, useCount: 1, lastUsedAt: ts, lastAmount: amount, lastUnit: unit, lastMealType: mealType })
        .onConflictDoUpdate({
          target: s.foodUsage.foodId,
          set: {
            useCount: sql`${s.foodUsage.useCount} + 1`,
            lastUsedAt: ts,
            lastAmount: amount,
            lastUnit: unit,
            lastMealType: mealType,
          },
        })
        .run();
      emitChange(['usage']);
    },

    usageOf(foodId: string) {
      return db.select().from(s.foodUsage).where(eq(s.foodUsage.foodId, foodId)).get() ?? null;
    },

    portions(foodId: string) {
      return db.select().from(s.foodPortions).where(eq(s.foodPortions.foodId, foodId)).all();
    },

    addPortion(foodId: string, label: string, amount: number): string {
      const id = newId();
      db.insert(s.foodPortions).values({ id, foodId, label: label.trim(), amount, createdAt: Date.now() }).run();
      emitChange(['foods']);
      return id;
    },

    deletePortion(id: string): void {
      db.delete(s.foodPortions).where(eq(s.foodPortions.id, id)).run();
      emitChange(['foods']);
    },

    /**
     * Instant local search. Every token must appear in name, brand or alt name.
     * Ranking follows the brief: frequently used, then recent, then favourites,
     * then the rest of the database; inside a tier, better name matches first.
     */
    search(query: string, options: { limit?: number; category?: FoodCategory | null } = {}): FoodSearchItem[] {
      const limit = options.limit ?? 40;
      const q = normalizeSearch(query);
      const digits = query.replace(/\D/g, '');
      if (digits.length >= 8 && digits.length === query.trim().length) {
        const byCode = db.select().from(s.foodBarcodes).where(eq(s.foodBarcodes.barcode, digits)).get();
        if (byCode) return this.rank(loadFoods([byCode.foodId]), q);
      }
      const tokens = q.split(' ').filter(Boolean).slice(0, 6);
      const conditions = tokens.map((t) => like(s.foods.searchText, `%${t.replace(/[%_]/g, '')}%`));
      if (options.category) conditions.push(eq(s.foods.category, options.category));
      const ids = db
        .select({ id: s.foods.id })
        .from(s.foods)
        .leftJoin(s.foodUsage, eq(s.foodUsage.foodId, s.foods.id))
        .where(conditions.length ? and(...conditions) : undefined)
        .orderBy(desc(sql`coalesce(${s.foodUsage.useCount}, 0)`), s.foods.name)
        .limit(limit * 3)
        .all()
        .map((r) => r.id);
      return this.rank(loadFoods(ids), q).slice(0, limit);
    },

    rank(foods: Food[], normalizedQuery: string): FoodSearchItem[] {
      if (foods.length === 0) return [];
      const usage = new Map(
        db
          .select()
          .from(s.foodUsage)
          .where(inArray(s.foodUsage.foodId, foods.map((f) => f.id)))
          .all()
          .map((u) => [u.foodId, u]),
      );
      const now = Date.now();
      const nameScore = (f: Food): number => {
        if (!normalizedQuery) return 0;
        const name = normalizeSearch(f.name);
        if (name === normalizedQuery) return 0;
        if (name.startsWith(normalizedQuery)) return 1;
        if (name.split(' ').some((w) => w.startsWith(normalizedQuery.split(' ')[0] ?? ''))) return 2;
        return 3;
      };
      return foods
        .map((food) => {
          const u = usage.get(food.id);
          const useCount = u?.useCount ?? 0;
          const lastUsedAt = u?.lastUsedAt ?? null;
          const tier =
            useCount >= 3 ? 0 : lastUsedAt && now - lastUsedAt < RECENT_WINDOW_MS ? 1 : food.isFavorite ? 2 : 3;
          return { food, useCount, lastUsedAt, lastAmount: u?.lastAmount ?? null, lastUnit: u?.lastUnit ?? null, tier };
        })
        .sort(
          (a, b) =>
            a.tier - b.tier ||
            nameScore(a.food) - nameScore(b.food) ||
            b.useCount - a.useCount ||
            (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0) ||
            a.food.name.length - b.food.name.length,
        );
    },

    recent(limit = 20): FoodSearchItem[] {
      const ids = db
        .select({ id: s.foodUsage.foodId })
        .from(s.foodUsage)
        .orderBy(desc(s.foodUsage.lastUsedAt))
        .limit(limit)
        .all()
        .map((r) => r.id);
      const foods = loadFoods(ids);
      const ranked = new Map(this.rank(foods, '').map((r) => [r.food.id, r]));
      return ids.map((id) => ranked.get(id)).filter((r): r is FoodSearchItem => Boolean(r));
    },

    frequent(limit = 20): FoodSearchItem[] {
      const ids = db
        .select({ id: s.foodUsage.foodId })
        .from(s.foodUsage)
        .orderBy(desc(s.foodUsage.useCount), desc(s.foodUsage.lastUsedAt))
        .limit(limit)
        .all()
        .map((r) => r.id);
      const ranked = new Map(this.rank(loadFoods(ids), '').map((r) => [r.food.id, r]));
      return ids.map((id) => ranked.get(id)).filter((r): r is FoodSearchItem => Boolean(r));
    },

    favorites(): FoodSearchItem[] {
      const ids = db
        .select({ id: s.favoriteFoods.foodId })
        .from(s.favoriteFoods)
        .orderBy(desc(s.favoriteFoods.createdAt))
        .all()
        .map((r) => r.id);
      const ranked = new Map(this.rank(loadFoods(ids), '').map((r) => [r.food.id, r]));
      return ids.map((id) => ranked.get(id)).filter((r): r is FoodSearchItem => Boolean(r));
    },

    /**
     * Smart meal suggestions: foods the user usually logs in this meal (last 60 days),
     * most frequent first. Pure history, no guessing.
     */
    suggestedForMeal(mealType: MealType, sinceDate: string, limit = 8): FoodSearchItem[] {
      const rows = db
        .select({ id: s.mealEntries.foodId, n: sql<number>`count(*)` })
        .from(s.mealEntries)
        .innerJoin(s.meals, eq(s.meals.id, s.mealEntries.mealId))
        .where(and(eq(s.meals.type, mealType), sql`${s.meals.date} >= ${sinceDate}`, sql`${s.mealEntries.foodId} is not null`))
        .groupBy(s.mealEntries.foodId)
        .orderBy(desc(sql`count(*)`))
        .limit(limit)
        .all()
        .filter((r) => r.n >= 2 && r.id);
      const ids = rows.map((r) => r.id as string);
      const ranked = new Map(this.rank(loadFoods(ids), '').map((r) => [r.food.id, r]));
      return ids.map((id) => ranked.get(id)).filter((r): r is FoodSearchItem => Boolean(r));
    },

    /**
     * Every food as "Scrivi cosa hai mangiato" sees it: names, portions, energy and the
     * user's habit (how often, and how much last time in the food's base unit). One
     * query, read once when the screen opens.
     */
    textFoods(): TextFood[] {
      const rows = db
        .select({
          id: s.foods.id,
          name: s.foods.name,
          brand: s.foods.brand,
          altName: s.foods.altName,
          source: s.foods.source,
          category: s.foods.category,
          servingSize: s.foods.servingSize,
          servingLabel: s.foods.servingLabel,
          pieceWeight: s.foods.pieceWeight,
          packageSize: s.foods.packageSize,
          density: s.foods.density,
          basis: s.foodNutrition.basis,
          kcal: s.foodNutrition.energyKcal,
          useCount: s.foodUsage.useCount,
          lastAmount: s.foodUsage.lastAmount,
          lastUnit: s.foodUsage.lastUnit,
        })
        .from(s.foods)
        .leftJoin(s.foodNutrition, eq(s.foodNutrition.foodId, s.foods.id))
        .leftJoin(s.foodUsage, eq(s.foodUsage.foodId, s.foods.id))
        .all();
      return rows.map((r) => {
        const basis: NutritionBasis = r.basis === '100ml' ? '100ml' : '100g';
        let lastBaseAmount: number | null = null;
        if (r.lastAmount != null && r.lastUnit && (PORTION_UNITS as readonly string[]).includes(r.lastUnit)) {
          const conv = toBaseQuantity(r.lastAmount, r.lastUnit as PortionUnit, {
            basis,
            servingAmount: r.servingSize,
            servingLabel: r.servingLabel,
            pieceGrams: r.pieceWeight,
            packageAmount: r.packageSize,
            density: r.density,
          });
          lastBaseAmount = conv && conv.baseQuantity > 0 ? conv.baseQuantity : null;
        }
        return {
          id: r.id,
          name: r.name,
          brand: r.brand,
          altName: r.altName,
          source: r.source as FoodSource,
          category: r.category as FoodCategory,
          basis,
          servingSize: r.servingSize,
          servingLabel: r.servingLabel,
          pieceWeight: r.pieceWeight,
          packageSize: r.packageSize,
          density: r.density,
          kcal100: r.kcal,
          useCount: r.useCount ?? 0,
          lastBaseAmount,
        };
      });
    },

    /** Foods the user created or saved from scans, for the personal database screen. */
    personal(): Food[] {
      const ids = db
        .select({ id: s.foods.id })
        .from(s.foods)
        .where(eq(s.foods.isUserCreated, true))
        .orderBy(desc(s.foods.updatedAt))
        .all()
        .map((r) => r.id);
      return loadFoods(ids);
    },

    count(): number {
      return db.select({ n: sql<number>`count(*)` }).from(s.foods).get()?.n ?? 0;
    },
  };
}

export type FoodsRepository = ReturnType<typeof createFoodsRepository>;
