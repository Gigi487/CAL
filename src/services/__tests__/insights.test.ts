import { computeMealInsights, computePeriodInsights } from '../insights';
import type { PeriodStats } from '../stats';
import type { MealEntry, MealWithEntries, NutrientValues } from '@/types/domain';

const goals = { calories: 2000, protein: 100, carbs: 250, fat: 70, fiber: 30, waterMl: 2000, effectiveFrom: '1970-01-01' };

const entry = (name: string, nutrients: NutrientValues, isEstimated = false): MealEntry => ({ name, nutrients, isEstimated }) as MealEntry;

function meal(type: MealWithEntries['type'], entries: MealEntry[]): MealWithEntries {
  const totals: NutrientValues = {};
  for (const e of entries) {
    for (const [k, v] of Object.entries(e.nutrients) as [keyof NutrientValues, number | null][]) {
      if (v != null) totals[k] = (totals[k] ?? 0) + v;
    }
  }
  return { type, meal: null, entries, totals };
}

const kinds = (m: MealWithEntries) => computeMealInsights({ meal: m, goals }).map((i) => i.kind);
const find = (m: MealWithEntries, kind: string) => computeMealInsights({ meal: m, goals }).find((i) => i.kind === kind);

describe('osservazioni sul pasto', () => {
  it('non dice nulla su un pasto vuoto', () => {
    expect(computeMealInsights({ meal: meal('lunch', []), goals })).toEqual([]);
  });

  it("descrive peso sull'obiettivo e ripartizione dell'energia, che somma sempre a 100", () => {
    const m = meal('lunch', [entry('Pasta', { energyKcal: 500, protein: 18, carbs: 95, fat: 5, fiber: 4 })]);
    expect(find(m, 'meal_share')?.params).toEqual({ percent: 25 });
    const split = find(m, 'meal_split')!.params;
    expect(Number(split.protein) + Number(split.carbs) + Number(split.fat)).toBe(100);
  });

  it("indica l'alimento che porta la maggior parte delle calorie", () => {
    const m = meal('lunch', [
      entry('Insalata', { energyKcal: 40, protein: 2, carbs: 5, fat: 1, fiber: 3 }),
      entry("Olio extravergine d'oliva", { energyKcal: 180, protein: 0, carbs: 0, fat: 20, fiber: 0 }),
    ]);
    expect(find(m, 'meal_top_food')?.params).toEqual({ name: "Olio extravergine d'oliva", percent: 82 });
  });

  it('non ripete la quota di un macro già detta dalla ripartizione', () => {
    const plate = [entry('Pizza bianca', { energyKcal: 700, protein: 15, carbs: 120, fat: 18, fiber: 2 })];
    const lines = computeMealInsights({ meal: meal('dinner', plate), goals });
    const split = lines.find((i) => i.kind === 'meal_split')!.params;
    // Protein is 9% of the energy (in the split); the protein line gives grams and the daily goal.
    expect(split.protein).toBe(9);
    expect(lines.find((i) => i.kind === 'meal_protein_low')?.params).toEqual({ grams: 15, percent: 15 });
    expect(lines.map((i) => i.kind)).not.toContain('meal_fat_share');
  });

  it('riconosce proteine e fibre abbondanti', () => {
    const m = meal('dinner', [entry('Salmone e legumi', { energyKcal: 600, protein: 40, carbs: 50, fat: 25, fiber: 12 })]);
    expect(find(m, 'meal_protein')).toMatchObject({ params: { grams: 40, percent: 40 }, tone: 'positive' });
    expect(find(m, 'meal_fiber')).toMatchObject({ params: { grams: 12, percent: 40 }, tone: 'positive' });
  });

  it('segnala poche proteine o fibre solo nei pasti principali sostanziosi', () => {
    const plate = [entry('Pizza bianca', { energyKcal: 700, protein: 15, carbs: 120, fat: 18, fiber: 2 })];
    expect(kinds(meal('dinner', plate))).toEqual(expect.arrayContaining(['meal_protein_low', 'meal_fiber_low']));
    expect(kinds(meal('afternoon_snack', plate))).not.toEqual(expect.arrayContaining(['meal_protein_low']));
    expect(kinds(meal('afternoon_snack', plate))).not.toContain('meal_fiber_low');
  });

  it('non tratta una fibra non dichiarata come zero', () => {
    const m = meal('lunch', [entry('Panino', { energyKcal: 500, protein: 12, carbs: 80, fat: 14, fiber: null })]);
    expect(kinds(m)).not.toContain('meal_fiber_low');
  });

  it('descrive zuccheri e sale quando pesano', () => {
    const m = meal('breakfast', [entry('Cornetto e succo', { energyKcal: 400, protein: 6, carbs: 70, sugars: 40, fat: 10, salt: 2.34 })]);
    expect(find(m, 'meal_sugars')?.params).toEqual({ grams: 40, percent: 40 });
    expect(find(m, 'meal_salt')?.params).toEqual({ grams: 2.3 });
  });

  it('conta le stime (≈) e le voci senza macronutrienti', () => {
    const m = meal('lunch', [
      entry('Pasta', { energyKcal: 350, protein: 12, carbs: 70, fat: 2 }, true),
      entry('Olio', { energyKcal: 45, protein: 0, carbs: 0, fat: 5 }, true),
      entry('Aggiunta rapida', { energyKcal: 120 }),
    ]);
    expect(find(m, 'meal_estimated')?.params).toEqual({ count: 2 });
    expect(find(m, 'meal_partial')?.params).toEqual({ count: 1 });
  });
});

describe('osservazioni sul periodo', () => {
  const stats = (over: Partial<PeriodStats> = {}): PeriodStats => ({
    days: 7,
    loggedDays: 5,
    average: { energyKcal: 1900, protein: 80, carbs: 230, fat: 65, fiber: 18, waterMl: 1500 },
    goalDays: 3,
    macroShare: { protein: 0.18, carbs: 0.5, fat: 0.32 },
    ...over,
  });

  it('dice solo che non ci sono dati quando nessun giorno è registrato', () => {
    expect(computePeriodInsights(stats({ loggedDays: 0 }), goals).map((i) => i.kind)).toEqual(['period_empty']);
  });

  it('riassume media, giorni in linea, ripartizione, proteine, fibre e acqua', () => {
    const out = computePeriodInsights(stats(), goals);
    expect(out.map((i) => i.kind)).toEqual(['period_logged', 'period_energy', 'period_goal_days', 'period_split', 'period_protein', 'period_fiber', 'period_water']);
    expect(out.find((i) => i.kind === 'period_energy')?.params).toEqual({ kcal: 1900, percent: 95 });
    expect(out.find((i) => i.kind === 'period_protein')?.params).toEqual({ grams: 80, percent: 80 });
    expect(out.find((i) => i.kind === 'period_water')?.params).toEqual({ ml: 1500, percent: 75 });
  });

  it("tace sull'acqua se non è mai stata registrata", () => {
    const out = computePeriodInsights(stats({ average: { ...stats().average, waterMl: 0 } }), goals);
    expect(out.map((i) => i.kind)).not.toContain('period_water');
  });
});
