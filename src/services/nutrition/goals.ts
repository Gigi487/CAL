import type { ActivityLevel, GoalProfile, NutritionGoals } from '@/types/domain';
import { ENERGY_FACTORS } from './calc';

/**
 * Goal helpers. The app never sets goals by itself: `suggestGoals` only produces a
 * proposal the user can read, adjust and apply. Proposals are kept moderate on
 * purpose (no aggressive deficits) and are informative, not medical advice.
 */

export const DEFAULT_GOALS: Omit<NutritionGoals, 'effectiveFrom'> = {
  calories: 2000,
  protein: 90,
  carbs: 250,
  fat: 70,
  fiber: 30,
  waterMl: 2000,
};

export const GOAL_LIMITS = {
  calories: { min: 800, max: 6000 },
  protein: { min: 0, max: 400 },
  carbs: { min: 0, max: 900 },
  fat: { min: 0, max: 400 },
  fiber: { min: 0, max: 120 },
  waterMl: { min: 0, max: 8000 },
} as const;

const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

/** Mifflin-St Jeor resting energy expenditure. */
export function restingEnergy(p: Required<Pick<GoalProfile, 'sex' | 'ageYears' | 'heightCm' | 'weightKg'>>): number {
  const base = 10 * (p.weightKg ?? 0) + 6.25 * (p.heightCm ?? 0) - 5 * (p.ageYears ?? 0);
  return p.sex === 'male' ? base + 5 : base - 161;
}

export interface GoalSuggestion {
  goals: Omit<NutritionGoals, 'effectiveFrom'>;
  restingKcal: number;
  maintenanceKcal: number;
}

export function suggestGoals(profile: GoalProfile): GoalSuggestion | null {
  const { sex, ageYears, heightCm, weightKg, activity, intent } = profile;
  if (!sex || !ageYears || !heightCm || !weightKg || !activity) return null;
  if (ageYears < 18 || ageYears > 100 || heightCm < 120 || heightCm > 230 || weightKg < 35 || weightKg > 300) return null;

  const resting = restingEnergy({ sex, ageYears, heightCm, weightKg });
  const maintenance = resting * ACTIVITY_FACTOR[activity];
  // Gentle adjustments only (about 10%), never below resting energy.
  const factor = intent === 'gentle_loss' ? 0.9 : intent === 'gentle_gain' ? 1.1 : 1;
  const calories = Math.max(resting, Math.round((maintenance * factor) / 10) * 10);

  const protein = Math.round(weightKg * 1.2);
  const fat = Math.round((calories * 0.3) / ENERGY_FACTORS.fat);
  const carbs = Math.max(0, Math.round((calories - protein * ENERGY_FACTORS.protein - fat * ENERGY_FACTORS.fat) / ENERGY_FACTORS.carbs));
  const fiber = Math.round((calories / 1000) * 14);
  const waterMl = Math.round((weightKg * 33) / 50) * 50;

  return {
    goals: { calories, protein, carbs, fat, fiber, waterMl },
    restingKcal: Math.round(resting),
    maintenanceKcal: Math.round(maintenance),
  };
}

/** Grams of each macro from an energy target and a percentage split. */
export function macrosFromPercent(
  calories: number,
  split: { protein: number; carbs: number; fat: number },
): { protein: number; carbs: number; fat: number } {
  return {
    protein: Math.round((calories * split.protein) / 100 / ENERGY_FACTORS.protein),
    carbs: Math.round((calories * split.carbs) / 100 / ENERGY_FACTORS.carbs),
    fat: Math.round((calories * split.fat) / 100 / ENERGY_FACTORS.fat),
  };
}

/** Energy implied by macro goals, to show whether macros and calories agree. */
export const kcalFromMacroGoals = (g: { protein: number; carbs: number; fat: number }): number =>
  g.protein * ENERGY_FACTORS.protein + g.carbs * ENERGY_FACTORS.carbs + g.fat * ENERGY_FACTORS.fat;

export type GoalField = keyof typeof GOAL_LIMITS;

export function validateGoal(field: GoalField, value: number): boolean {
  const lim = GOAL_LIMITS[field];
  return Number.isFinite(value) && value >= lim.min && value <= lim.max;
}

/** Picks the goals in force on a given day from a history sorted by effectiveFrom asc. */
export function goalsForDate<T extends { effectiveFrom: string }>(history: readonly T[], date: string): T | null {
  let current: T | null = null;
  for (const g of history) {
    if (g.effectiveFrom <= date) current = g;
    else break;
  }
  return current ?? history[0] ?? null;
}
