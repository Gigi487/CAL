import type { DailySummary, NutritionGoals, WeightEntry } from '@/types/domain';
import { goalsForDate } from '@/services/nutrition/goals';
import { macroEnergyKcal, roundTo } from '@/services/nutrition/calc';
import { addDays, dateRange, diffDays, fromDateKey, startOfWeek } from '@/utils/date';

/**
 * Progress statistics computed from daily summaries. Days without entries are not
 * averaged as zero: averages are over logged days, and consistency says how many.
 */

export type Metric = 'energyKcal' | 'protein' | 'carbs' | 'fat' | 'fiber' | 'waterMl';

export interface PeriodStats {
  days: number;
  loggedDays: number;
  average: Record<Metric, number>;
  goalDays: number;
  macroShare: { protein: number; carbs: number; fat: number };
}

const isLogged = (s: DailySummary | undefined) => !!s && s.entryCount > 0;

export function periodStats(summaries: DailySummary[], start: string, end: string, goalHistory: NutritionGoals[]): PeriodStats {
  const byDate = new Map(summaries.map((s) => [s.date, s]));
  const days = dateRange(start, end);
  const logged = days.map((d) => byDate.get(d)).filter(isLogged) as DailySummary[];
  const avg = (k: Metric) => (logged.length ? logged.reduce((a, s) => a + s[k], 0) / logged.length : 0);
  const waterDays = days.map((d) => byDate.get(d)).filter((s): s is DailySummary => !!s && s.waterMl > 0);
  const goalDays = logged.filter((s) => {
    const g = goalsForDate(goalHistory, s.date);
    if (!g || g.calories <= 0) return false;
    const r = s.energyKcal / g.calories;
    return r >= 0.9 && r <= 1.1;
  }).length;
  const totals = logged.reduce((a, s) => ({ protein: a.protein + s.protein, carbs: a.carbs + s.carbs, fat: a.fat + s.fat }), { protein: 0, carbs: 0, fat: 0 });
  const energy = macroEnergyKcal(totals);
  const sum = energy.protein + energy.carbs + energy.fat || 1;
  return {
    days: days.length,
    loggedDays: logged.length,
    average: {
      energyKcal: avg('energyKcal'),
      protein: avg('protein'),
      carbs: avg('carbs'),
      fat: avg('fat'),
      fiber: avg('fiber'),
      waterMl: waterDays.length ? waterDays.reduce((a, s) => a + s.waterMl, 0) / waterDays.length : 0,
    },
    goalDays,
    macroShare: { protein: energy.protein / sum, carbs: energy.carbs / sum, fat: energy.fat / sum },
  };
}

export interface Bucket {
  key: string;
  start: string;
  end: string;
  protein: number;
  carbs: number;
  fat: number;
  values: Record<Metric, number>;
  logged: number;
}

/** Daily buckets up to 45 days, weekly averages (of logged days) beyond. */
export function bucketize(summaries: DailySummary[], start: string, end: string): Bucket[] {
  const byDate = new Map(summaries.map((s) => [s.date, s]));
  const days = dateRange(start, end);
  const weekly = days.length > 45;
  const groups = new Map<string, string[]>();
  for (const d of days) {
    const key = weekly ? startOfWeek(d) : d;
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }
  return [...groups.entries()].map(([key, ds]) => {
    const logged = ds.map((d) => byDate.get(d)).filter(isLogged) as DailySummary[];
    const waterDays = ds.map((d) => byDate.get(d)).filter((s): s is DailySummary => !!s && s.waterMl > 0);
    const n = logged.length || 1;
    const mean = (k: Metric) => logged.reduce((a, s) => a + s[k], 0) / n;
    const values: Record<Metric, number> = {
      energyKcal: logged.length ? mean('energyKcal') : 0,
      protein: logged.length ? mean('protein') : 0,
      carbs: logged.length ? mean('carbs') : 0,
      fat: logged.length ? mean('fat') : 0,
      fiber: logged.length ? mean('fiber') : 0,
      waterMl: waterDays.length ? waterDays.reduce((a, s) => a + s.waterMl, 0) / waterDays.length : 0,
    };
    const energy = macroEnergyKcal(values);
    return { key, start: ds[0], end: ds[ds.length - 1], protein: energy.protein, carbs: energy.carbs, fat: energy.fat, values, logged: logged.length };
  });
}

/** Trailing moving average over calendar days (not over entries). */
export function movingAverage(entries: WeightEntry[], windowDays = 7): { date: string; value: number }[] {
  if (entries.length === 0) return [];
  const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
  // One value per day (last of the day).
  const perDay = new Map<string, number>();
  for (const e of sorted) perDay.set(e.date, e.weightKg);
  const days = [...perDay.keys()];
  return days.map((d) => {
    const from = addDays(d, -(windowDays - 1));
    const vals = days.filter((x) => x >= from && x <= d).map((x) => perDay.get(x) as number);
    return { date: d, value: roundTo(vals.reduce((a, b) => a + b, 0) / vals.length, 2) };
  });
}

/** Weekly change of the moving average over the last two weeks; small changes count as stable. */
export function weightTrend(entries: WeightEntry[]): { perWeekKg: number; direction: 'flat' | 'down' | 'up' } | null {
  const avg = movingAverage(entries);
  if (avg.length < 2) return null;
  const last = avg[avg.length - 1];
  const ref = [...avg].reverse().find((a) => diffDays(last.date, a.date) >= 7) ?? avg[0];
  const span = Math.max(1, diffDays(last.date, ref.date));
  const perWeekKg = ((last.value - ref.value) / span) * 7;
  const direction = Math.abs(perWeekKg) < 0.2 ? 'flat' : perWeekKg < 0 ? 'down' : 'up';
  return { perWeekKg: roundTo(perWeekKg, 2), direction };
}

export const dayNumber = (key: string) => Math.round(fromDateKey(key).getTime() / 86_400_000);
