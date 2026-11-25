import { asc, between, desc, eq, sql } from 'drizzle-orm';
import type { DailySummary, WaterEntry, WeightEntry } from '@/types/domain';
import { AppError } from '@/utils/errors';
import { newId } from '@/utils/id';
import { emitChange } from '../events';
import * as s from '../schema';
import type { AppDatabase } from '../types';
import { tombstone } from './shared';

type Tx = Parameters<Parameters<AppDatabase['transaction']>[0]>[0] | AppDatabase;

/** Water is part of the daily summary, so every write refreshes that row. */
function refreshWaterSummary(tx: Tx, date: string) {
  const ml =
    tx
      .select({ ml: sql<number>`coalesce(sum(${s.waterEntries.amountMl}), 0)` })
      .from(s.waterEntries)
      .where(eq(s.waterEntries.date, date))
      .get()?.ml ?? 0;
  const existing = tx.select().from(s.dailySummaries).where(eq(s.dailySummaries.date, date)).get();
  if (existing) {
    if (ml === 0 && existing.entryCount === 0) tx.delete(s.dailySummaries).where(eq(s.dailySummaries.date, date)).run();
    else tx.update(s.dailySummaries).set({ waterMl: ml, updatedAt: Date.now() }).where(eq(s.dailySummaries.date, date)).run();
  } else if (ml > 0) {
    tx.insert(s.dailySummaries).values({ date, waterMl: ml, updatedAt: Date.now() }).run();
  }
}

export const WATER_LIMIT_ML = 5000;

export function createWaterRepository(db: AppDatabase) {
  return {
    listForDate(date: string): WaterEntry[] {
      return db
        .select()
        .from(s.waterEntries)
        .where(eq(s.waterEntries.date, date))
        .orderBy(asc(s.waterEntries.createdAt))
        .all()
        .map((w) => ({ id: w.id, date: w.date, time: w.time, amountMl: w.amountMl, createdAt: w.createdAt }));
    },

    totalFor(date: string): number {
      return (
        db
          .select({ ml: sql<number>`coalesce(sum(${s.waterEntries.amountMl}), 0)` })
          .from(s.waterEntries)
          .where(eq(s.waterEntries.date, date))
          .get()?.ml ?? 0
      );
    },

    add(date: string, amountMl: number, time: string | null = null): string {
      if (!(amountMl > 0) || amountMl > WATER_LIMIT_ML) throw new AppError('validation', 'Invalid water amount');
      const id = newId();
      const ts = Date.now();
      db.transaction((tx) => {
        tx.insert(s.waterEntries).values({ id, date, time, amountMl, createdAt: ts, updatedAt: ts }).run();
        refreshWaterSummary(tx, date);
      });
      emitChange(['water', 'summaries']);
      return id;
    },

    update(id: string, amountMl: number): void {
      if (!(amountMl > 0) || amountMl > WATER_LIMIT_ML) throw new AppError('validation', 'Invalid water amount');
      const row = db.select().from(s.waterEntries).where(eq(s.waterEntries.id, id)).get();
      if (!row) return;
      db.transaction((tx) => {
        tx.update(s.waterEntries).set({ amountMl, updatedAt: Date.now() }).where(eq(s.waterEntries.id, id)).run();
        refreshWaterSummary(tx, row.date);
      });
      emitChange(['water', 'summaries']);
    },

    delete(id: string): WaterEntry | null {
      const row = db.select().from(s.waterEntries).where(eq(s.waterEntries.id, id)).get();
      if (!row) return null;
      db.transaction((tx) => {
        tx.delete(s.waterEntries).where(eq(s.waterEntries.id, id)).run();
        tombstone(tx, 'water_entries', id);
        refreshWaterSummary(tx, row.date);
      });
      emitChange(['water', 'summaries']);
      return { id: row.id, date: row.date, time: row.time, amountMl: row.amountMl, createdAt: row.createdAt };
    },

    inRange(start: string, end: string): WaterEntry[] {
      return db
        .select()
        .from(s.waterEntries)
        .where(between(s.waterEntries.date, start, end))
        .orderBy(asc(s.waterEntries.date), asc(s.waterEntries.createdAt))
        .all()
        .map((w) => ({ id: w.id, date: w.date, time: w.time, amountMl: w.amountMl, createdAt: w.createdAt }));
    },
  };
}

export function createWeightRepository(db: AppDatabase) {
  const map = (w: typeof s.weightEntries.$inferSelect): WeightEntry => ({
    id: w.id,
    date: w.date,
    time: w.time,
    weightKg: w.weightKg,
    notes: w.notes,
  });
  const check = (kg: number) => {
    if (!(kg >= 20 && kg <= 400)) throw new AppError('validation', 'Weight out of range');
  };
  return {
    list(range?: { start: string; end: string }): WeightEntry[] {
      return db
        .select()
        .from(s.weightEntries)
        .where(range ? between(s.weightEntries.date, range.start, range.end) : undefined)
        .orderBy(asc(s.weightEntries.date), asc(s.weightEntries.createdAt))
        .all()
        .map(map);
    },

    latest(): WeightEntry | null {
      const w = db.select().from(s.weightEntries).orderBy(desc(s.weightEntries.date), desc(s.weightEntries.createdAt)).limit(1).get();
      return w ? map(w) : null;
    },

    first(): WeightEntry | null {
      const w = db.select().from(s.weightEntries).orderBy(asc(s.weightEntries.date), asc(s.weightEntries.createdAt)).limit(1).get();
      return w ? map(w) : null;
    },

    add(input: { date: string; weightKg: number; time?: string | null; notes?: string | null }): string {
      check(input.weightKg);
      const id = newId();
      const ts = Date.now();
      db.insert(s.weightEntries)
        .values({ id, date: input.date, time: input.time ?? null, weightKg: input.weightKg, notes: input.notes?.trim() || null, createdAt: ts, updatedAt: ts })
        .run();
      emitChange(['weight']);
      return id;
    },

    update(id: string, patch: { date?: string; weightKg?: number; notes?: string | null; time?: string | null }): void {
      if (patch.weightKg != null) check(patch.weightKg);
      db.update(s.weightEntries).set({ ...patch, updatedAt: Date.now() }).where(eq(s.weightEntries.id, id)).run();
      emitChange(['weight']);
    },

    delete(id: string): void {
      db.transaction((tx) => {
        tx.delete(s.weightEntries).where(eq(s.weightEntries.id, id)).run();
        tombstone(tx, 'weight_entries', id);
      });
      emitChange(['weight']);
    },

    deleteAll(): void {
      db.delete(s.weightEntries).run();
      emitChange(['weight']);
    },
  };
}

export function createSummariesRepository(db: AppDatabase) {
  return {
    range(start: string, end: string): DailySummary[] {
      return db
        .select()
        .from(s.dailySummaries)
        .where(between(s.dailySummaries.date, start, end))
        .orderBy(asc(s.dailySummaries.date))
        .all()
        .map(({ updatedAt: _u, ...rest }) => rest);
    },
    firstLoggedDate(): string | null {
      return db.select({ d: s.dailySummaries.date }).from(s.dailySummaries).orderBy(asc(s.dailySummaries.date)).limit(1).get()?.d ?? null;
    },
  };
}
