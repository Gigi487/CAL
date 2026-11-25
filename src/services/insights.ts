import type { MealWithEntries, NutrientValues, NutritionGoals } from '@/types/domain';
import { goalProgress, macroEnergySplit } from '@/services/nutrition/calc';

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
