import { computeRecipeNutrition } from '../recipes';
import { goalsForDate, kcalFromMacroGoals, macrosFromPercent, suggestGoals, validateGoal } from '../goals';
import { hasBlockingIssue, validatePer100 } from '../validation';

describe('validatePer100', () => {
  it('accepts a coherent label', () => {
    const issues = validatePer100({ energyKcal: 467, energyKj: 1960, fat: 17, saturatedFat: 8.1, carbs: 69, sugars: 24, fiber: 3.5, protein: 6.6, salt: 0.58 });
    expect(issues).toEqual([]);
  });

  it('flags 900 g of protein per 100 g as impossible without correcting it', () => {
    const values = { energyKcal: 400, protein: 900, carbs: 10, fat: 5 };
    const issues = validatePer100(values);
    expect(issues.map((i) => i.code)).toEqual(expect.arrayContaining(['exceeds_100g', 'macros_exceed_100g']));
    expect(hasBlockingIssue(issues)).toBe(true);
    expect(values.protein).toBe(900);
  });

  it('flags sugars above carbohydrates and saturates above fat', () => {
    const codes = validatePer100({ energyKcal: 200, carbs: 10, sugars: 30, fat: 5, saturatedFat: 9, protein: 5 }).map((i) => i.code);
    expect(codes).toContain('sugars_exceed_carbs');
    expect(codes).toContain('saturates_exceed_fat');
  });

  it('warns when declared energy does not match the macros', () => {
    const issues = validatePer100({ energyKcal: 120, protein: 10, carbs: 60, fat: 20 });
    const mismatch = issues.find((i) => i.code === 'energy_macro_mismatch');
    expect(mismatch?.severity).toBe('warning');
    expect(mismatch?.detail?.expectedKcal).toBe(460);
  });

  it('warns on kJ/kcal and salt/sodium inconsistencies', () => {
    const codes = validatePer100({ energyKcal: 250, energyKj: 2000, salt: 1, sodium: 900, protein: 10, carbs: 40, fat: 5 }).map((i) => i.code);
    expect(codes).toContain('kj_kcal_mismatch');
    expect(codes).toContain('salt_sodium_mismatch');
  });

  it('reports missing energy', () => {
    expect(validatePer100({ protein: 3 }).map((i) => i.code)).toContain('missing_energy');
  });
});

describe('goals', () => {
  it('suggests moderate goals and never below resting energy', () => {
    const s = suggestGoals({ sex: 'female', ageYears: 30, heightCm: 165, weightKg: 60, activity: 'light', intent: 'gentle_loss' });
    expect(s).not.toBeNull();
    expect(s!.restingKcal).toBe(1320);
    expect(s!.goals.calories).toBeGreaterThanOrEqual(s!.restingKcal);
    expect(s!.goals.calories).toBeCloseTo(s!.maintenanceKcal * 0.9, -1);
    expect(s!.goals.protein).toBe(72);
  });

  it('refuses incomplete or out-of-range profiles', () => {
    expect(suggestGoals({ sex: 'male', ageYears: 15, heightCm: 170, weightKg: 60, activity: 'light' })).toBeNull();
    expect(suggestGoals({ sex: 'male' })).toBeNull();
  });

  it('converts percentage splits to grams and back', () => {
    const g = macrosFromPercent(2000, { protein: 20, carbs: 50, fat: 30 });
    expect(g).toEqual({ protein: 100, carbs: 250, fat: 67 });
    expect(kcalFromMacroGoals(g)).toBe(2003);
  });

  it('validates goal ranges', () => {
    expect(validateGoal('calories', 2400)).toBe(true);
    expect(validateGoal('calories', 300)).toBe(false);
    expect(validateGoal('waterMl', Number.NaN)).toBe(false);
  });

  it('picks the goals in force on a given day', () => {
    const history = [
      { effectiveFrom: '2026-01-01', calories: 2000 },
      { effectiveFrom: '2026-06-01', calories: 2200 },
    ];
    expect(goalsForDate(history, '2026-03-10')?.calories).toBe(2000);
    expect(goalsForDate(history, '2026-06-01')?.calories).toBe(2200);
    expect(goalsForDate(history, '2025-12-31')?.calories).toBe(2000);
  });
});

describe('computeRecipeNutrition', () => {
  const ingredients = [
    { per100: { energyKcal: 359, protein: 13, carbs: 72, fat: 1.5, fiber: 3 }, baseQuantity: 320, grams: 320 },
    { per100: { energyKcal: 20, protein: 1.3, carbs: 3.5, fat: 0.2, fiber: 1.2 }, baseQuantity: 400, grams: 400 },
    { per100: { energyKcal: 884, protein: 0, carbs: 0, fat: 100, fiber: null }, baseQuantity: 30, grams: 30 },
  ];

  it('computes totals, per serving and per 100 g on the cooked weight', () => {
    const r = computeRecipeNutrition(ingredients, 4, 1100);
    expect(r.total.energyKcal).toBeCloseTo(1148.8 + 80 + 265.2, 1);
    expect(r.perServing.energyKcal).toBeCloseTo(r.total.energyKcal! / 4, 2);
    expect(r.per100g.energyKcal).toBeCloseTo((r.total.energyKcal! * 100) / 1100, 2);
    expect(r.rawWeightG).toBe(750);
    expect(r.weightBasisG).toBe(1100);
  });

  it('falls back to the raw weight and one serving', () => {
    const r = computeRecipeNutrition(ingredients, 0, null);
    expect(r.servings).toBe(1);
    expect(r.weightBasisG).toBe(750);
  });
});
