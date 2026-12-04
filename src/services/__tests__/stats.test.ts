import { bucketize, periodStats, weightTrend } from '../stats';
import { MEAL_REMINDER_DAYS, planMealReminders, waterTimes } from '../notifications';
import { computeInsights } from '../insights';
import type { DailySummary, MealWithEntries } from '@/types/domain';

jest.mock('expo-notifications', () => ({}));

const day = (date: string, kcal: number, extra: Partial<DailySummary> = {}): DailySummary => ({
  date,
  energyKcal: kcal,
  protein: 100,
  carbs: 250,
  fat: 70,
  fiber: 25,
  sugars: 50,
  saturatedFat: 20,
  salt: 5,
  waterMl: 0,
  entryCount: kcal > 0 ? 5 : 0,
  ...extra,
});

describe('periodStats', () => {
  const goals = [{ calories: 2000, protein: 100, carbs: 250, fat: 70, fiber: 30, waterMl: 2000, effectiveFrom: '1970-01-01' }];

  it('averages over logged days only and counts days within ±10% of the goal', () => {
    const s = periodStats([day('2026-11-01', 2000), day('2026-11-02', 2300), day('2026-11-04', 1900)], '2026-11-01', '2026-11-07', goals);
    expect(s.days).toBe(7);
    expect(s.loggedDays).toBe(3);
    expect(s.average.energyKcal).toBeCloseTo(2066.67, 1);
    expect(s.goalDays).toBe(2);
    expect(s.macroShare.protein + s.macroShare.carbs + s.macroShare.fat).toBeCloseTo(1, 5);
  });

  it('handles an empty period', () => {
    const s = periodStats([], '2026-11-01', '2026-11-07', goals);
    expect(s.loggedDays).toBe(0);
    expect(s.average.energyKcal).toBe(0);
  });
});

describe('bucketize', () => {
  it('keeps daily buckets for short ranges and weekly beyond 45 days', () => {
    expect(bucketize([], '2026-11-01', '2026-11-07')).toHaveLength(7);
    const weekly = bucketize([day('2026-09-02', 1800)], '2026-08-01', '2026-11-01');
    expect(weekly.length).toBeLessThan(20);
    const week = weekly.find((b) => b.start <= '2026-09-02' && b.end >= '2026-09-02')!;
    expect(week.values.energyKcal).toBe(1800);
  });
});

describe('weight', () => {
  const w = (date: string, kg: number) => ({ id: date, date, time: null, weightKg: kg, notes: null });

  it('measures the pace as the slope through the weighings, without lagging behind them', () => {
    // A drop of almost a kilo on 28 November, then flat: the pace follows the weighings.
    const entries = [w('2026-11-25', 90.9), w('2026-11-26', 90.9), w('2026-11-27', 90.8), w('2026-11-28', 90), w('2026-11-29', 90), w('2026-11-30', 90), w('2026-12-01', 90.2), w('2026-12-03', 89.9)];
    const trend = weightTrend(entries)!;
    expect(trend.direction).toBe('down');
    expect(trend.perWeekKg).toBeCloseTo(-0.97, 2);
  });

  it('calls a pace that reads as 0,2 kg a week a change, not stable', () => {
    // −0,18 kg a week is shown as −0,2: the direction follows the figure on screen.
    const trend = weightTrend([w('2026-11-01', 80), w('2026-11-08', 79.82), w('2026-11-15', 79.64)])!;
    expect(trend.direction).toBe('down');
  });

  it('looks back four weeks only', () => {
    const old = [w('2026-09-01', 95), w('2026-09-08', 94)];
    const recent = [w('2026-11-01', 80), w('2026-11-08', 80), w('2026-11-15', 80)];
    expect(weightTrend([...old, ...recent])!.direction).toBe('flat');
  });

  it('gives no trend before a week of weighings', () => {
    expect(weightTrend([w('2026-11-24', 72.9), w('2026-11-25', 72.4)])).toBeNull();
  });

  it('calls small changes stable', () => {
    const trend = weightTrend([w('2026-11-01', 70), w('2026-11-08', 70.1), w('2026-11-15', 70.05)])!;
    expect(trend.direction).toBe('flat');
  });
});

describe('notifications schedule', () => {
  it('spaces water reminders and caps them', () => {
    expect(waterTimes({ enabled: true, everyMinutes: 120, from: '09:00', to: '20:00' })).toEqual([
      { hour: 9, minute: 0 },
      { hour: 11, minute: 0 },
      { hour: 13, minute: 0 },
      { hour: 15, minute: 0 },
      { hour: 17, minute: 0 },
      { hour: 19, minute: 0 },
    ]);
    expect(waterTimes({ enabled: true, everyMinutes: 30, from: '08:00', to: '22:00' })).toHaveLength(6);
    expect(waterTimes({ enabled: true, everyMinutes: 60, from: '20:00', to: '08:00' })).toEqual([]);
  });

  const meals = { enabled: true, times: { breakfast: '08:00', lunch: '13:00', dinner: '20:00' } };
  const now = new Date(2026, 10, 30, 12, 0);

  it('plans one dated meal reminder per meal and day, from now on', () => {
    const plan = planMealReminders(meals, () => false, now);
    expect(plan).toHaveLength(3 * MEAL_REMINDER_DAYS - 1);
    // Breakfast at 08:00 has already passed today.
    expect(plan.slice(0, 3).map((p) => p.id)).toEqual(['meal:2026-11-30:lunch:1300', 'meal:2026-11-30:dinner:2000', 'meal:2026-12-01:breakfast:0800']);
    expect(plan[0].at).toEqual(new Date(2026, 10, 30, 13, 0));
  });

  it('skips the reminder of a meal that is already logged', () => {
    const plan = planMealReminders(meals, (date, meal) => date === '2026-11-30' && meal === 'lunch', now);
    expect(plan.map((p) => p.id)).not.toContain('meal:2026-11-30:lunch:1300');
    expect(plan.map((p) => p.id)).toContain('meal:2026-12-01:lunch:1300');
  });

  it('plans nothing when meal reminders are off or times are invalid', () => {
    expect(planMealReminders({ ...meals, enabled: false }, () => false, now)).toEqual([]);
    expect(planMealReminders({ enabled: true, times: { lunch: '25:00' } }, () => false, now)).toEqual([]);
  });
});

describe('insights', () => {
  const goals = { calories: 2000, protein: 100, carbs: 250, fat: 70, fiber: 30, waterMl: 2000, effectiveFrom: '1970-01-01' };
  const meal = (type: MealWithEntries['type'], totals: MealWithEntries['totals'], n = 1): MealWithEntries => ({
    type,
    meal: null,
    entries: Array.from({ length: n }, () => ({}) as never),
    totals,
  });

  it('suggests starting the day when nothing is logged', () => {
    expect(computeInsights({ isToday: true, hour: 9, meals: [], totals: {}, goals, waterMl: 0 }).map((i) => i.kind)).toEqual(['start_day']);
  });

  it('is neutral: describes fat share and missing water, never judges', () => {
    const kinds = computeInsights({
      isToday: true,
      hour: 16,
      meals: [meal('lunch', { energyKcal: 800, protein: 20, carbs: 40, fat: 60 })],
      totals: { energyKcal: 800, protein: 20, carbs: 40, fat: 60 },
      goals,
      waterMl: 0,
    }).map((i) => i.kind);
    expect(kinds).toEqual(expect.arrayContaining(['few_entries', 'no_water', 'meal_fat_share']));
  });

  it('acknowledges reached goals', () => {
    const kinds = computeInsights({
      isToday: false,
      hour: 21,
      meals: [meal('dinner', { energyKcal: 2000, protein: 120, carbs: 200, fat: 70, fiber: 35 }, 6)],
      totals: { energyKcal: 2000, protein: 120, carbs: 200, fat: 70, fiber: 35 },
      goals,
      waterMl: 2100,
    }).map((i) => i.kind);
    expect(kinds).toEqual(expect.arrayContaining(['protein_reached', 'fiber_reached', 'water_reached', 'goal_reached']));
  });
});
