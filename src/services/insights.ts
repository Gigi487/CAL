import type { MealType, MealWithEntries, NutrientValues, NutritionGoals } from '@/types/domain';
import { goalProgress, macroEnergyKcal, macroEnergySplit } from '@/services/nutrition/calc';
import { wholePercentages, type PeriodStats } from '@/services/stats';

/**
 * Contextual hints shown on Home. Rules are deterministic and work offline.
 * Language is neutral by design: they describe, never judge or prescribe.
 */
export type InsightKind =
  | 'few_entries'
  | 'no_water'
  | 'protein_reached'
  | 'fiber_reached'
  | 'meal_fat_share'
  | 'remaining'
  | 'goal_reached'
  | 'water_reached'
  | 'start_day';

export interface Insight {
  kind: InsightKind;
  params: Record<string, string | number>;
  tone: 'info' | 'positive';
}

export function computeInsights(input: {
  isToday: boolean;
  hour: number;
  meals: MealWithEntries[];
  totals: NutrientValues;
  goals: NutritionGoals;
  waterMl: number;
}): Insight[] {
  const { meals, totals, goals, waterMl, hour, isToday } = input;
  const out: Insight[] = [];
  const entryCount = meals.reduce((a, m) => a + m.entries.length, 0);
  const kcal = goalProgress(totals.energyKcal, goals.calories);

  if (entryCount === 0) {
    if (isToday) out.push({ kind: 'start_day', params: {}, tone: 'info' });
    return out;
  }
  if (isToday && hour >= 15 && entryCount <= 2) out.push({ kind: 'few_entries', params: { count: entryCount }, tone: 'info' });
  if (isToday && hour >= 12 && waterMl === 0) out.push({ kind: 'no_water', params: {}, tone: 'info' });
  if (waterMl >= goals.waterMl && goals.waterMl > 0) out.push({ kind: 'water_reached', params: {}, tone: 'positive' });
  if ((totals.protein ?? 0) >= goals.protein && goals.protein > 0) out.push({ kind: 'protein_reached', params: {}, tone: 'positive' });
  if ((totals.fiber ?? 0) >= goals.fiber && goals.fiber > 0) out.push({ kind: 'fiber_reached', params: {}, tone: 'positive' });

  for (const m of meals) {
    if (m.entries.length === 0) continue;
    const split = macroEnergySplit(m.totals);
    if ((m.totals.energyKcal ?? 0) >= 300 && split.fat >= 0.5) {
      out.push({ kind: 'meal_fat_share', params: { meal: m.type, percent: Math.round(split.fat * 100) }, tone: 'info' });
      break;
    }
  }

  if (kcal.ratio >= 0.95 && kcal.ratio <= 1.05) out.push({ kind: 'goal_reached', params: {}, tone: 'positive' });
  else if (kcal.remaining > 0 && isToday && hour >= 17) out.push({ kind: 'remaining', params: { kcal: Math.round(kcal.remaining) }, tone: 'info' });

  return out;
}

/**
 * Observations on one meal, in place of the cloud "Analisi del pasto" (removed in 1.1.0).
 * Same rules as above: fixed thresholds, numbers taken from the diary, no judgement.
 * Ordered from the most general to the most specific; the meal screen shows them all.
 */
export type MealInsightKind =
  | 'meal_share'
  | 'meal_split'
  | 'meal_top_food'
  | 'meal_protein'
  | 'meal_protein_low'
  | 'meal_fiber'
  | 'meal_fiber_low'
  | 'meal_sugars'
  | 'meal_salt'
  | 'meal_estimated'
  | 'meal_partial';

export interface MealInsight {
  kind: MealInsightKind;
  params: Record<string, string | number>;
  tone: 'info' | 'positive';
}

/** Lunch and dinner: the meals where a plate usually carries protein and vegetables. */
const MAIN_MEALS: readonly MealType[] = ['lunch', 'dinner'];

const value = (v: number | null | undefined) => (v != null && Number.isFinite(v) ? v : 0);
const declared = (v: number | null | undefined) => v != null && Number.isFinite(v);
const oneDecimal = (n: number) => Math.round(n * 10) / 10;

export function computeMealInsights(input: { meal: MealWithEntries; goals: NutritionGoals }): MealInsight[] {
  const { meal, goals } = input;
  const out: MealInsight[] = [];
  const entries = meal.entries;
  if (entries.length === 0) return out;
  const t = meal.totals;
  const kcal = value(t.energyKcal);
  const protein = value(t.protein);
  const fiber = value(t.fiber);
  const main = MAIN_MEALS.includes(meal.type);

  if (goals.calories > 0 && kcal > 0) {
    out.push({ kind: 'meal_share', params: { percent: Math.round((kcal / goals.calories) * 100) }, tone: 'info' });
  }

  const energy = macroEnergyKcal(t);
  if (energy.protein + energy.carbs + energy.fat > 0) {
    const [p, c, f] = wholePercentages([energy.protein, energy.carbs, energy.fat]);
    out.push({ kind: 'meal_split', params: { protein: p!, carbs: c!, fat: f! }, tone: 'info' });
  }

  if (entries.length >= 2 && kcal >= 100) {
    const top = entries.reduce((a, b) => (value(b.nutrients.energyKcal) > value(a.nutrients.energyKcal) ? b : a));
    const share = value(top.nutrients.energyKcal) / kcal;
    if (share >= 0.4) out.push({ kind: 'meal_top_food', params: { name: top.name, percent: Math.round(share * 100) }, tone: 'info' });
  }

  // The split line already gives each macro's share of the meal's energy: the lines below add
  // what it does not say (grams, the share of the daily goal), never the same figure again.
  const split = macroEnergySplit(t);
  const proteinOfGoal = goals.protein > 0 ? Math.round((protein / goals.protein) * 100) : 0;
  if (protein >= 20) {
    out.push({ kind: 'meal_protein', params: { grams: Math.round(protein), percent: proteinOfGoal }, tone: 'positive' });
  } else if (main && kcal >= 400 && split.protein > 0 && split.protein < 0.12 && goals.protein > 0) {
    out.push({ kind: 'meal_protein_low', params: { grams: Math.round(protein), percent: proteinOfGoal }, tone: 'info' });
  }

  if (fiber >= 8) {
    out.push({
      kind: 'meal_fiber',
      params: { grams: Math.round(fiber), percent: goals.fiber > 0 ? Math.round((fiber / goals.fiber) * 100) : 0 },
      tone: 'positive',
    });
  } else if (main && kcal >= 400 && fiber < 3 && entries.every((e) => declared(e.nutrients.fiber))) {
    // Only when every food declares fibre: a missing value is not a zero.
    out.push({ kind: 'meal_fiber_low', params: { grams: oneDecimal(fiber) }, tone: 'info' });
  }

  const sugars = value(t.sugars);
  if (kcal >= 150 && (sugars * 4) / kcal >= 0.25) {
    out.push({ kind: 'meal_sugars', params: { grams: Math.round(sugars), percent: Math.round(((sugars * 4) / kcal) * 100) }, tone: 'info' });
  }

  const salt = value(t.salt);
  if (salt >= 2) out.push({ kind: 'meal_salt', params: { grams: oneDecimal(salt) }, tone: 'info' });

  const estimated = entries.filter((e) => e.isEstimated).length;
  if (estimated > 0) out.push({ kind: 'meal_estimated', params: { count: estimated }, tone: 'info' });

  const partial = entries.filter((e) => !declared(e.nutrients.protein) || !declared(e.nutrients.carbs) || !declared(e.nutrients.fat)).length;
  if (partial > 0) out.push({ kind: 'meal_partial', params: { count: partial }, tone: 'info' });

  return out;
}

/** Observations over a span of days (Osservazioni, "Ultimi 7 giorni"). Averages are over logged days. */
export type PeriodInsightKind =
  | 'period_empty'
  | 'period_logged'
  | 'period_energy'
  | 'period_goal_days'
  | 'period_split'
  | 'period_protein'
  | 'period_fiber'
  | 'period_water';

export interface PeriodInsight {
  kind: PeriodInsightKind;
  params: Record<string, string | number>;
  tone: 'info' | 'positive';
}

export function computePeriodInsights(stats: PeriodStats, goals: NutritionGoals): PeriodInsight[] {
  const out: PeriodInsight[] = [];
  if (stats.loggedDays === 0) return [{ kind: 'period_empty', params: { days: stats.days }, tone: 'info' }];
  const a = stats.average;
  out.push({ kind: 'period_logged', params: { count: stats.loggedDays, days: stats.days }, tone: stats.loggedDays === stats.days ? 'positive' : 'info' });
  if (goals.calories > 0) {
    out.push({ kind: 'period_energy', params: { kcal: Math.round(a.energyKcal), percent: Math.round((a.energyKcal / goals.calories) * 100) }, tone: 'info' });
    out.push({ kind: 'period_goal_days', params: { count: stats.goalDays, logged: stats.loggedDays }, tone: stats.goalDays > 0 ? 'positive' : 'info' });
  }
  const share = stats.macroShare;
  if (share.protein + share.carbs + share.fat > 0) {
    const [p, c, f] = wholePercentages([share.protein, share.carbs, share.fat]);
    out.push({ kind: 'period_split', params: { protein: p!, carbs: c!, fat: f! }, tone: 'info' });
  }
  if (goals.protein > 0) {
    const percent = Math.round((a.protein / goals.protein) * 100);
    out.push({ kind: 'period_protein', params: { grams: Math.round(a.protein), percent }, tone: percent >= 100 ? 'positive' : 'info' });
  }
  if (goals.fiber > 0) {
    const percent = Math.round((a.fiber / goals.fiber) * 100);
    out.push({ kind: 'period_fiber', params: { grams: Math.round(a.fiber), percent }, tone: percent >= 100 ? 'positive' : 'info' });
  }
  if (a.waterMl > 0) {
    const percent = goals.waterMl > 0 ? Math.round((a.waterMl / goals.waterMl) * 100) : 0;
    out.push({ kind: 'period_water', params: { ml: Math.round(a.waterMl / 10) * 10, percent }, tone: percent >= 100 ? 'positive' : 'info' });
  }
  return out;
}
