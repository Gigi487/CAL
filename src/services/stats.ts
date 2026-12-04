import type { DailySummary, GoalMaintenance, NutritionGoals, WeightEntry } from '@/types/domain';
import { goalsForDate } from '@/services/nutrition/goals';
import { macroEnergyKcal, roundTo } from '@/services/nutrition/calc';
import { addDays, dateRange, diffDays, fromDateKey, startOfWeek, todayKey } from '@/utils/date';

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

/** How far back the weekly pace looks: recent enough to be today's pace, long enough to outlast daily swings. */
export const PACE_WINDOW_DAYS = 28;

/**
 * Weekly pace of the weight: the least-squares slope through the weighings of the last
 * four weeks (one value per day, the mean of that day's weighings), so it follows the line
 * the chart draws instead of lagging behind it. Paces that read as 0,1 kg a week or less
 * count as stable. It needs three days of weighings at least a week apart end to end: a
 * rate stretched from a day or two would only magnify daily swings.
 */
export function weightTrend(entries: WeightEntry[], windowDays = PACE_WINDOW_DAYS): { perWeekKg: number; direction: 'flat' | 'down' | 'up' } | null {
  if (entries.length === 0) return null;
  const perDay = new Map<string, number[]>();
  for (const e of entries) perDay.set(e.date, [...(perDay.get(e.date) ?? []), e.weightKg]);
  const last = [...perDay.keys()].sort().pop() as string;
  const from = addDays(last, -(windowDays - 1));
  const pts = [...perDay.entries()]
    .filter(([d]) => d >= from)
    .map(([d, vals]) => ({ x: -diffDays(last, d), y: vals.reduce((a, b) => a + b, 0) / vals.length }));
  if (pts.length < 3 || -Math.min(...pts.map((p) => p.x)) < 7) return null;
  const mx = pts.reduce((a, p) => a + p.x, 0) / pts.length;
  const my = pts.reduce((a, p) => a + p.y, 0) / pts.length;
  const sxx = pts.reduce((a, p) => a + (p.x - mx) ** 2, 0);
  const sxy = pts.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0);
  const perWeekKg = (sxy / sxx) * 7;
  // Judged on the figure people read (one decimal), so "Stabile" never sits beside "−0,2 kg".
  const shown = Math.round(perWeekKg * 10) / 10;
  const direction = Math.abs(shown) < 0.2 ? 'flat' : shown < 0 ? 'down' : 'up';
  return { perWeekKg: roundTo(perWeekKg, 2), direction };
}

export const dayNumber = (key: string) => Math.round(fromDateKey(key).getTime() / 86_400_000);

// ---------------------------------------------------------------- periods

/** "week" is a calendar week, Monday to Sunday; numbers are trailing windows of that many days. */
export type PeriodRange = 'week' | 30 | 90 | 180 | 365;

export interface Period {
  start: string;
  end: string;
  /** Same length, right before `start` (for "Rispetto al periodo precedente"). */
  prevStart: string;
  prevEnd: string;
  /** Last day with data so far: `end`, or today when the period is still running. */
  dataEnd: string;
  containsToday: boolean;
}

/**
 * The period shown in Progressi, `offset` whole periods before the current one. The current
 * week runs Monday to Sunday and can hold days still to come; trailing windows end today.
 */
export function periodFor(range: PeriodRange, offset: number, today: string = todayKey()): Period {
  const back = Math.max(0, Math.floor(offset));
  let start: string;
  let end: string;
  if (range === 'week') {
    start = addDays(startOfWeek(today), -7 * back);
    end = addDays(start, 6);
  } else {
    end = addDays(today, -range * back);
    start = addDays(end, -(range - 1));
  }
  const length = diffDays(end, start) + 1;
  const prevEnd = addDays(start, -1);
  return {
    start,
    end,
    prevStart: addDays(prevEnd, -(length - 1)),
    prevEnd,
    dataEnd: end > today ? today : end,
    containsToday: start <= today && today <= end,
  };
}

// ---------------------------------------------------------------- energy balance

export type MaintenanceBasis = 'profile' | 'goal';

/** The app's current estimate from the data in Obiettivi, used to recognise goals saved before their source was recorded. */
export interface MaintenanceEstimate {
  calories: number;
  maintenanceKcal: number;
}

/**
 * Maintenance for a day: the estimate from Obiettivi when the calorie goal in force was
 * calculated by the app, the user's own calorie goal when it was typed.
 */
export function maintenanceFor(goal: GoalMaintenance, estimate: MaintenanceEstimate | null): { kcal: number; basis: MaintenanceBasis } {
  if (goal.calorieSource === 'suggested' && goal.maintenanceKcal != null && goal.maintenanceKcal > 0) return { kcal: goal.maintenanceKcal, basis: 'profile' };
  if (goal.calorieSource === 'manual') return { kcal: goal.calories, basis: 'goal' };
  if (estimate && Math.round(goal.calories) === estimate.calories) return { kcal: estimate.maintenanceKcal, basis: 'profile' };
  return { kcal: goal.calories, basis: 'goal' };
}

/** Whole percentages of `counts` that add up to exactly 100 (largest remainder). */
export function wholePercentages(counts: number[]): number[] {
  const total = counts.reduce((a, b) => a + b, 0);
  if (total <= 0) return counts.map(() => 0);
  const raw = counts.map((n) => (n / total) * 100);
  const out = raw.map(Math.floor);
  let left = 100 - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, rest: r - Math.floor(r) })).sort((a, b) => b.rest - a.rest || a.i - b.i);
  for (const { i } of order) {
    if (left <= 0) break;
    out[i] += 1;
    left -= 1;
  }
  return out;
}

export interface EnergyBalance {
  /** Days compared: closed (before today) and with at least one entry. */
  days: number;
  deficitDays: number;
  surplusDays: number;
  /** Days that matched maintenance to the kcal. */
  evenDays: number;
  /** Whole percentages of `days`, summing to 100. */
  share: { deficit: number; surplus: number; even: number };
  consumedKcal: number;
  maintenanceKcal: number;
  /** consumed − maintenance: below zero is a deficit, above zero a surplus. */
  balanceKcal: number;
  /** Maintenance per day when it is the same on every day compared, otherwise null. */
  dailyMaintenance: number | null;
  basis: MaintenanceBasis | 'mixed' | null;
  /** Today falls in the period and is left out because the day is still in progress. */
  todayExcluded: boolean;
}

/**
 * Deficit and surplus for a period. Only closed days with entries count: a day without
 * entries is missing data, not a deficit, and today is left out until it is over. Returns
 * null when the user has no goals of their own, so there is no maintenance to compare with.
 */
export function energyBalance(
  summaries: DailySummary[],
  start: string,
  end: string,
  goals: GoalMaintenance[],
  estimate: MaintenanceEstimate | null,
  today: string = todayKey(),
): EnergyBalance | null {
  if (goals.length === 0) return null;
  const byDate = new Map(summaries.map((s) => [s.date, s]));
  let deficitDays = 0;
  let surplusDays = 0;
  let evenDays = 0;
  let consumed = 0;
  let maintenance = 0;
  const perDay = new Set<number>();
  const bases = new Set<MaintenanceBasis>();
  for (const d of dateRange(start, end)) {
    if (d >= today) break;
    const s = byDate.get(d);
    if (!isLogged(s)) continue;
    const goal = goalsForDate(goals, d);
    if (!goal) continue;
    const m = maintenanceFor(goal, estimate);
    const eaten = Math.round(s!.energyKcal);
    const keep = Math.round(m.kcal);
    if (eaten < keep) deficitDays++;
    else if (eaten > keep) surplusDays++;
    else evenDays++;
    consumed += eaten;
    maintenance += keep;
    perDay.add(keep);
    bases.add(m.basis);
  }
  const days = deficitDays + surplusDays + evenDays;
  const [deficit, surplus, even] = wholePercentages([deficitDays, surplusDays, evenDays]);
  return {
    days,
    deficitDays,
    surplusDays,
    evenDays,
    share: { deficit, surplus, even },
    consumedKcal: consumed,
    maintenanceKcal: maintenance,
    balanceKcal: consumed - maintenance,
    dailyMaintenance: perDay.size === 1 ? [...perDay][0] : null,
    basis: bases.size === 0 ? null : bases.size === 1 ? [...bases][0] : 'mixed',
    todayExcluded: start <= today && today <= end,
  };
}
