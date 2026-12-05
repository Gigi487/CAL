import { and, asc, between, eq, inArray, sql } from 'drizzle-orm';
import {
  MEAL_TYPES,
  type EntrySource,
  type MealEntry,
  type MealType,
  type MealWithEntries,
  type NutrientValues,
  type NutritionBasis,
  type PortionContext,
  type PortionUnit,
  type ValueSources,
} from '@/types/domain';
import { scaleNutrients, sumNutrients } from '@/services/nutrition/calc';
import { toBaseQuantity } from '@/services/nutrition/portions';
import { timeKey, todayKey } from '@/utils/date';
import { AppError } from '@/utils/errors';
import { newId } from '@/utils/id';
import { emitChange } from '../events';
import { mapEntry, nutrientColumnsFrom, toJson, type MealRow } from '../mappers';
import * as s from '../schema';
import type { AppDatabase } from '../types';
import { tombstone } from './shared';

type Tx = Parameters<Parameters<AppDatabase['transaction']>[0]>[0];

export interface NewEntryInput {
  date: string;
  mealType: MealType;
  foodId?: string | null;
  recipeId?: string | null;
  name: string;
  brand?: string | null;
  amount: number;
  unit: PortionUnit;
  /** Per-100 values (per 100 g or 100 ml), copied into the entry as a snapshot. */
  per100: NutrientValues;
  basis: NutritionBasis;
  portionContext?: PortionContext;
  dataSource: EntrySource;
  valueSources?: ValueSources;
  isEstimated?: boolean;
  confidence?: number | null;
  photoUri?: string | null;
  time?: string | null;
  notes?: string | null;
}

/** Quick add: calories and macros typed directly, no food behind them. */
export interface QuickAddInput {
  date: string;
  mealType: MealType;
  name: string;
  nutrients: NutrientValues;
  time?: string | null;
  notes?: string | null;
}

export interface EntryPatch {
  name?: string;
  amount?: number;
  unit?: PortionUnit;
  per100?: NutrientValues;
  valueSources?: ValueSources;
  time?: string | null;
  notes?: string | null;
  photoUri?: string | null;
}

export interface MealMetaPatch {
  time?: string | null;
  notes?: string | null;
  photoUri?: string | null;
  rating?: number | null;
  hungerBefore?: number | null;
  fullnessAfter?: number | null;
}

export interface DayView {
  date: string;
  meals: MealWithEntries[];
  totals: NutrientValues;
  entryCount: number;
}

function resolveQuantity(amount: number, unit: PortionUnit, ctx: PortionContext): number {
  const conv = toBaseQuantity(amount, unit, ctx);
  if (!conv) throw new AppError('validation', `Unit ${unit} is not available for this food`);
  return conv.baseQuantity;
}

export function createDiaryRepository(db: AppDatabase) {
  const ensureMeal = (tx: Tx | AppDatabase, date: string, type: MealType): MealRow => {
    const existing = tx.select().from(s.meals).where(and(eq(s.meals.date, date), eq(s.meals.type, type))).get();
    if (existing) return existing;
    const ts = Date.now();
    const row = {
      id: newId(),
      date,
      type,
      time: null,
      notes: null,
      photoUri: null,
      rating: null,
      hungerBefore: null,
      fullnessAfter: null,
      createdAt: ts,
      updatedAt: ts,
    };
    tx.insert(s.meals).values(row).run();
    return row;
  };

  const nextPosition = (tx: Tx | AppDatabase, mealId: string): number => {
    const r = tx
      .select({ p: sql<number>`coalesce(max(${s.mealEntries.position}), -1)` })
      .from(s.mealEntries)
      .where(eq(s.mealEntries.mealId, mealId))
      .get();
    return (r?.p ?? -1) + 1;
  };

  /** Recomputes the materialised totals of one day from its entries and water. */
  const refreshSummary = (tx: Tx | AppDatabase, date: string) => {
    const t = tx
      .select({
        energyKcal: sql<number>`coalesce(sum(${s.mealEntries.energyKcal}), 0)`,
        protein: sql<number>`coalesce(sum(${s.mealEntries.protein}), 0)`,
        carbs: sql<number>`coalesce(sum(${s.mealEntries.carbs}), 0)`,
        fat: sql<number>`coalesce(sum(${s.mealEntries.fat}), 0)`,
        fiber: sql<number>`coalesce(sum(${s.mealEntries.fiber}), 0)`,
        sugars: sql<number>`coalesce(sum(${s.mealEntries.sugars}), 0)`,
        saturatedFat: sql<number>`coalesce(sum(${s.mealEntries.saturatedFat}), 0)`,
        salt: sql<number>`coalesce(sum(${s.mealEntries.salt}), 0)`,
        entryCount: sql<number>`count(${s.mealEntries.id})`,
      })
      .from(s.mealEntries)
      .innerJoin(s.meals, eq(s.meals.id, s.mealEntries.mealId))
      .where(eq(s.meals.date, date))
      .get();
    const water = tx
      .select({ ml: sql<number>`coalesce(sum(${s.waterEntries.amountMl}), 0)` })
      .from(s.waterEntries)
      .where(eq(s.waterEntries.date, date))
      .get();
    const values = {
      energyKcal: t?.energyKcal ?? 0,
      protein: t?.protein ?? 0,
      carbs: t?.carbs ?? 0,
      fat: t?.fat ?? 0,
      fiber: t?.fiber ?? 0,
      sugars: t?.sugars ?? 0,
      saturatedFat: t?.saturatedFat ?? 0,
      salt: t?.salt ?? 0,
      waterMl: water?.ml ?? 0,
      entryCount: t?.entryCount ?? 0,
      updatedAt: Date.now(),
    };
    if (values.entryCount === 0 && values.waterMl === 0) {
      tx.delete(s.dailySummaries).where(eq(s.dailySummaries.date, date)).run();
      return;
    }
    tx.insert(s.dailySummaries)
      .values({ date, ...values })
      .onConflictDoUpdate({ target: s.dailySummaries.date, set: values })
      .run();
  };

  const insertEntry = (tx: Tx, input: NewEntryInput): string => {
    const ctx: PortionContext = input.portionContext ?? { basis: input.basis };
    const baseQuantity = resolveQuantity(input.amount, input.unit, ctx);
    const meal = ensureMeal(tx, input.date, input.mealType);
    const ts = Date.now();
    const id = newId();
    const consumed = scaleNutrients(input.per100, baseQuantity, 100);
    tx.insert(s.mealEntries)
      .values({
        id,
        mealId: meal.id,
        foodId: input.foodId ?? null,
        recipeId: input.recipeId ?? null,
        name: input.name.trim(),
        brand: input.brand ?? null,
        amount: input.amount,
        unit: input.unit,
        baseQuantity,
        per100: JSON.stringify(input.per100),
        basis: input.basis,
        portionContext: toJson(ctx),
        ...nutrientColumnsFrom(consumed),
        dataSource: input.dataSource,
        valueSources: toJson(input.valueSources ?? {}),
        isEstimated: input.isEstimated ?? false,
        confidence: input.confidence ?? null,
        photoUri: input.photoUri ?? null,
        // Logged today without an explicit time: it was eaten now (shown next to the meal name).
        time: input.time ?? (input.date === todayKey() ? timeKey() : null),
        notes: input.notes ?? null,
        position: nextPosition(tx, meal.id),
        createdAt: ts,
        updatedAt: ts,
      })
      .run();
    if (input.foodId) {
      tx.insert(s.foodUsage)
        .values({ foodId: input.foodId, useCount: 1, lastUsedAt: ts, lastAmount: input.amount, lastUnit: input.unit, lastMealType: input.mealType })
        .onConflictDoUpdate({
          target: s.foodUsage.foodId,
          set: {
            useCount: sql`${s.foodUsage.useCount} + 1`,
            lastUsedAt: ts,
            lastAmount: input.amount,
            lastUnit: input.unit,
            lastMealType: input.mealType,
          },
        })
        .run();
    }
    return id;
  };

  const loadEntryRow = (id: string) =>
    db
      .select()
      .from(s.mealEntries)
      .innerJoin(s.meals, eq(s.meals.id, s.mealEntries.mealId))
      .where(eq(s.mealEntries.id, id))
      .get();

  const entryToInput = (e: MealEntry, date: string, mealType: MealType): NewEntryInput => ({
    date,
    mealType,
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
    confidence: e.confidence,
    photoUri: e.photoUri,
    time: e.time,
    notes: e.notes,
  });

  const changed = () => emitChange(['entries', 'meals', 'summaries', 'usage']);

  const repo = {
    refreshSummary: (date: string) => {
      refreshSummary(db, date);
      emitChange(['summaries']);
    },

    getDay(date: string): DayView {
      const mealRows = db.select().from(s.meals).where(eq(s.meals.date, date)).all();
      const ids = mealRows.map((m) => m.id);
      const entryRows = ids.length
        ? db
            .select()
            .from(s.mealEntries)
            .where(inArray(s.mealEntries.mealId, ids))
            .orderBy(asc(s.mealEntries.position), asc(s.mealEntries.createdAt))
            .all()
        : [];
      const meals: MealWithEntries[] = MEAL_TYPES.map((type) => {
        const meal = mealRows.find((m) => m.type === type) ?? null;
        const entries = meal ? entryRows.filter((e) => e.mealId === meal.id).map((e) => mapEntry(e, meal)) : [];
        return {
          type,
          meal: meal
            ? {
                id: meal.id,
                date: meal.date,
                type,
                time: meal.time,
                notes: meal.notes,
                photoUri: meal.photoUri,
                rating: meal.rating,
                hungerBefore: meal.hungerBefore,
                fullnessAfter: meal.fullnessAfter,
              }
            : null,
          entries,
          totals: sumNutrients(entries.map((e) => e.nutrients)),
        };
      });
      const all = meals.flatMap((m) => m.entries);
      return { date, meals, totals: sumNutrients(all.map((e) => e.nutrients)), entryCount: all.length };
    },

    getEntry(id: string): MealEntry | null {
      const r = loadEntryRow(id);
      return r ? mapEntry(r.meal_entries, r.meals) : null;
    },

    addEntry(input: NewEntryInput): string {
      if (!(input.amount > 0)) throw new AppError('validation', 'Quantity must be positive');
      const id = db.transaction((tx) => {
        const entryId = insertEntry(tx, input);
        refreshSummary(tx, input.date);
        return entryId;
      });
      changed();
      return id;
    },

    addEntries(inputs: NewEntryInput[]): string[] {
      const ids = db.transaction((tx) => {
        const out = inputs.map((i) => insertEntry(tx, i));
        for (const d of new Set(inputs.map((i) => i.date))) refreshSummary(tx, d);
        return out;
      });
      changed();
      return ids;
    },

    quickAdd(input: QuickAddInput): string {
      // Stored as 100 "g" of a pseudo-food whose per-100 values are the totals typed.
      return repo.addEntry({
        date: input.date,
        mealType: input.mealType,
        name: input.name,
        amount: 100,
        unit: 'g',
        per100: input.nutrients,
        basis: '100g',
        portionContext: { basis: '100g' },
        dataSource: 'quick_add',
        valueSources: Object.fromEntries(Object.keys(input.nutrients).map((k) => [k, 'manual'])),
        time: input.time,
        notes: input.notes,
      });
    },

    updateEntry(id: string, patch: EntryPatch): void {
      const r = loadEntryRow(id);
      if (!r) throw new AppError('database', 'Entry not found');
      const current = mapEntry(r.meal_entries, r.meals);
      const amount = patch.amount ?? current.amount;
      const unit = patch.unit ?? current.unit;
      const per100 = patch.per100 ?? current.per100;
      const baseQuantity = resolveQuantity(amount, unit, current.portionContext);
      const consumed = scaleNutrients(per100, baseQuantity, 100);
      // A quantity the user sets is no longer Cal's estimate (≈ goes away).
      const quantityChanged = amount !== current.amount || unit !== current.unit;
      db.transaction((tx) => {
        tx.update(s.mealEntries)
          .set({
            name: patch.name?.trim() || current.name,
            amount,
            unit,
            isEstimated: quantityChanged ? false : current.isEstimated,
            baseQuantity,
            per100: JSON.stringify(per100),
            ...nutrientColumnsFrom(consumed),
            valueSources: patch.valueSources ? toJson(patch.valueSources) : r.meal_entries.valueSources,
            dataSource: patch.per100 && current.dataSource !== 'quick_add' ? 'manual' : current.dataSource,
            time: patch.time !== undefined ? patch.time : current.time,
            notes: patch.notes !== undefined ? patch.notes : current.notes,
            photoUri: patch.photoUri !== undefined ? patch.photoUri : current.photoUri,
            updatedAt: Date.now(),
          })
          .where(eq(s.mealEntries.id, id))
          .run();
        refreshSummary(tx, current.date);
      });
      changed();
    },

    /** Moves an entry to another meal and/or day. */
    moveEntry(id: string, date: string, mealType: MealType): void {
      const r = loadEntryRow(id);
      if (!r) throw new AppError('database', 'Entry not found');
      db.transaction((tx) => {
        const meal = ensureMeal(tx, date, mealType);
        tx.update(s.mealEntries)
          .set({ mealId: meal.id, position: nextPosition(tx, meal.id), updatedAt: Date.now() })
          .where(eq(s.mealEntries.id, id))
          .run();
        refreshSummary(tx, r.meals.date);
        if (date !== r.meals.date) refreshSummary(tx, date);
      });
      changed();
    },

    duplicateEntry(id: string, target?: { date: string; mealType: MealType }): string {
      const e = repo.getEntry(id);
      if (!e) throw new AppError('database', 'Entry not found');
      return repo.addEntry(entryToInput(e, target?.date ?? e.date, target?.mealType ?? e.mealType));
    },

    deleteEntry(id: string): void {
      const r = loadEntryRow(id);
      if (!r) return;
      db.transaction((tx) => {
        tx.delete(s.mealEntries).where(eq(s.mealEntries.id, id)).run();
        tombstone(tx, 'meal_entries', id);
        refreshSummary(tx, r.meals.date);
      });
      changed();
    },

    /** Restores a deleted entry (undo from the snackbar). */
    restoreEntry(entry: MealEntry): string {
      return repo.addEntry(entryToInput(entry, entry.date, entry.mealType));
    },

    deleteMeal(date: string, type: MealType): MealEntry[] {
      const day = repo.getDay(date);
      const meal = day.meals.find((m) => m.type === type);
      if (!meal?.meal) return [];
      db.transaction((tx) => {
        tx.delete(s.meals).where(eq(s.meals.id, meal.meal!.id)).run();
        tombstone(tx, 'meals', meal.meal!.id);
        for (const e of meal.entries) tombstone(tx, 'meal_entries', e.id);
        refreshSummary(tx, date);
      });
      changed();
      return meal.entries;
    },

    /** Copies all entries of a meal to another day/meal. Returns the new ids. */
    copyMeal(from: { date: string; type: MealType }, to: { date: string; type: MealType }, entryIds?: string[]): string[] {
      const source = repo.getDay(from.date).meals.find((m) => m.type === from.type);
      const entries = (source?.entries ?? []).filter((e) => !entryIds || entryIds.includes(e.id));
      if (entries.length === 0) return [];
      return repo.addEntries(entries.map((e) => ({ ...entryToInput(e, to.date, to.type), time: null })));
    },

    /** Copies a whole day (or some of its meals) onto another day. */
    copyDay(fromDate: string, toDate: string, mealTypes?: MealType[]): string[] {
      const day = repo.getDay(fromDate);
      const inputs = day.meals
        .filter((m) => !mealTypes || mealTypes.includes(m.type))
        .flatMap((m) => m.entries.map((e) => ({ ...entryToInput(e, toDate, m.type), time: null })));
      return inputs.length ? repo.addEntries(inputs) : [];
    },

    updateMealMeta(date: string, type: MealType, patch: MealMetaPatch): void {
      db.transaction((tx) => {
        const meal = ensureMeal(tx, date, type);
        tx.update(s.meals)
          .set({ ...patch, updatedAt: Date.now() })
          .where(eq(s.meals.id, meal.id))
          .run();
      });
      emitChange(['meals']);
    },

    entriesInRange(start: string, end: string): MealEntry[] {
      return db
        .select()
        .from(s.mealEntries)
        .innerJoin(s.meals, eq(s.meals.id, s.mealEntries.mealId))
        .where(between(s.meals.date, start, end))
        .orderBy(asc(s.meals.date), asc(s.mealEntries.createdAt))
        .all()
        .map((r) => mapEntry(r.meal_entries, r.meals));
    },

    mealsInRange(start: string, end: string) {
      return db.select().from(s.meals).where(between(s.meals.date, start, end)).orderBy(asc(s.meals.date)).all();
    },

    /** Days that have at least one entry, newest first (for the diary calendar). */
    loggedDates(start: string, end: string): string[] {
      return db
        .select({ date: s.dailySummaries.date })
        .from(s.dailySummaries)
        .where(and(between(s.dailySummaries.date, start, end), sql`${s.dailySummaries.entryCount} > 0`))
        .all()
        .map((r) => r.date);
    },

    photos(limit = 200) {
      return db
        .select({ id: s.mealEntries.id, uri: s.mealEntries.photoUri, name: s.mealEntries.name, date: s.meals.date, createdAt: s.mealEntries.createdAt })
        .from(s.mealEntries)
        .innerJoin(s.meals, eq(s.meals.id, s.mealEntries.mealId))
        .where(sql`${s.mealEntries.photoUri} is not null`)
        .orderBy(sql`${s.mealEntries.createdAt} desc`)
        .limit(limit)
        .all();
    },

    clearPhotoReferences(): void {
      db.update(s.mealEntries).set({ photoUri: null }).run();
      db.update(s.meals).set({ photoUri: null }).run();
      emitChange(['entries', 'meals', 'images']);
    },

    /** Deletes the diary between two dates (inclusive), or everything. */
    deleteHistory(range?: { start: string; end: string }): void {
      db.transaction((tx) => {
        const where = range ? between(s.meals.date, range.start, range.end) : undefined;
        const mealIds = tx.select({ id: s.meals.id }).from(s.meals).where(where).all().map((m) => m.id);
        if (mealIds.length) tx.delete(s.meals).where(inArray(s.meals.id, mealIds)).run();
        const waterWhere = range ? between(s.waterEntries.date, range.start, range.end) : undefined;
        tx.delete(s.waterEntries).where(waterWhere).run();
        tx.delete(s.dailySummaries)
          .where(range ? between(s.dailySummaries.date, range.start, range.end) : undefined)
          .run();
      });
      emitChange(['entries', 'meals', 'summaries', 'water']);
    },
  };
  return repo;
}

export type DiaryRepository = ReturnType<typeof createDiaryRepository>;
