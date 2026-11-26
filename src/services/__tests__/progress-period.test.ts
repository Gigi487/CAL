import { energyBalance, maintenanceFor, periodFor, wholePercentages } from '../stats';
import { confirmPastDayEdit, earliestPastDay, usePastDayStore } from '@/stores/past-day';
import type { DailySummary, GoalMaintenance } from '@/types/domain';
import { todayKey } from '@/utils/date';

const TODAY = '2026-11-26'; // a Thursday

const day = (date: string, kcal: number, entries = kcal > 0 ? 3 : 0): DailySummary => ({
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
  entryCount: entries,
});

const manual = (calories: number, effectiveFrom = '1970-01-01'): GoalMaintenance => ({ effectiveFrom, calories, calorieSource: 'manual', maintenanceKcal: null });

describe('periodFor', () => {
  it('shows the calendar week holding today, Monday to Sunday, with the days to come', () => {
    const p = periodFor('week', 0, TODAY);
    expect(p).toMatchObject({ start: '2026-11-23', end: '2026-11-29', dataEnd: TODAY, containsToday: true, prevStart: '2026-11-16', prevEnd: '2026-11-22' });
  });

  it('steps back whole weeks without limit', () => {
    expect(periodFor('week', 1, TODAY)).toMatchObject({ start: '2026-11-16', end: '2026-11-22', dataEnd: '2026-11-22', containsToday: false });
    expect(periodFor('week', 52, TODAY)).toMatchObject({ start: '2025-11-24', end: '2025-11-30' });
  });

  it('keeps trailing windows ending today, and steps them back by their own length', () => {
    expect(periodFor(30, 0, TODAY)).toMatchObject({ start: '2026-10-28', end: TODAY, prevStart: '2026-09-28', prevEnd: '2026-10-27' });
    expect(periodFor(30, 1, TODAY)).toMatchObject({ start: '2026-09-28', end: '2026-10-27' });
  });
});

describe('maintenanceFor', () => {
  it('uses the estimate behind a calculated goal and the goal itself when typed', () => {
    expect(maintenanceFor({ effectiveFrom: '1970-01-01', calories: 2210, calorieSource: 'suggested', maintenanceKcal: 2456 }, null)).toEqual({ kcal: 2456, basis: 'profile' });
    expect(maintenanceFor(manual(2000), { calories: 2000, maintenanceKcal: 2400 })).toEqual({ kcal: 2000, basis: 'goal' });
  });

  it('recognises goals saved before their source was recorded by the current estimate', () => {
    const legacy: GoalMaintenance = { effectiveFrom: '1970-01-01', calories: 2210, calorieSource: null, maintenanceKcal: null };
    expect(maintenanceFor(legacy, { calories: 2210, maintenanceKcal: 2456 })).toEqual({ kcal: 2456, basis: 'profile' });
    expect(maintenanceFor(legacy, { calories: 2300, maintenanceKcal: 2456 })).toEqual({ kcal: 2210, basis: 'goal' });
    expect(maintenanceFor(legacy, null)).toEqual({ kcal: 2210, basis: 'goal' });
  });
});

describe('wholePercentages', () => {
  it('rounds to whole numbers that add up to 100', () => {
    expect(wholePercentages([3, 4])).toEqual([43, 57]);
    expect(wholePercentages([1, 7])).toEqual([13, 87]);
    expect(wholePercentages([1, 1, 1])).toEqual([34, 33, 33]);
    expect(wholePercentages([0, 0])).toEqual([0, 0]);
  });
});

describe('energyBalance', () => {
  const week = periodFor('week', 1, TODAY); // 16–22 Nov, all closed

  it('counts deficit and surplus days and the balance over logged days only', () => {
    const summaries = [day('2026-11-16', 1800), day('2026-11-17', 2300), day('2026-11-18', 1900), day('2026-11-19', 2100), day('2026-11-21', 2500)];
    const b = energyBalance(summaries, week.start, week.end, [manual(2000)], null, TODAY)!;
    expect(b.days).toBe(5);
    expect(b.deficitDays).toBe(2);
    expect(b.surplusDays).toBe(3);
    expect(b.share).toEqual({ deficit: 40, surplus: 60, even: 0 });
    expect(b.consumedKcal).toBe(10_600);
    expect(b.maintenanceKcal).toBe(10_000);
    expect(b.balanceKcal).toBe(600);
    expect(b.dailyMaintenance).toBe(2000);
    expect(b.basis).toBe('goal');
    expect(b.todayExcluded).toBe(false);
  });

  it('never counts a day without entries, even when water was logged', () => {
    const b = energyBalance([day('2026-11-16', 0, 0), { ...day('2026-11-17', 0, 0), waterMl: 1500 }, day('2026-11-18', 1500)], week.start, week.end, [manual(2000)], null, TODAY)!;
    expect(b.days).toBe(1);
    expect(b.deficitDays).toBe(1);
  });

  it('leaves today out while the day is in progress', () => {
    const now = periodFor('week', 0, TODAY);
    const b = energyBalance([day('2026-11-24', 2200), day(TODAY, 600)], now.start, now.end, [manual(2000)], null, TODAY)!;
    expect(b.days).toBe(1);
    expect(b.surplusDays).toBe(1);
    expect(b.consumedKcal).toBe(2200);
    expect(b.todayExcluded).toBe(true);
  });

  it('follows the goal in force on each day', () => {
    const history = [manual(2400), manual(2000, '2026-11-19')];
    const b = energyBalance([day('2026-11-17', 2300), day('2026-11-20', 2300)], week.start, week.end, history, null, TODAY)!;
    expect(b.deficitDays).toBe(1);
    expect(b.surplusDays).toBe(1);
    expect(b.maintenanceKcal).toBe(4400);
    expect(b.dailyMaintenance).toBeNull();
  });

  it('is unavailable without goals of the user’s own', () => {
    expect(energyBalance([day('2026-11-17', 2300)], week.start, week.end, [], null, TODAY)).toBeNull();
  });
});

describe('past-day confirmation', () => {
  afterEach(() => usePastDayStore.setState({ request: null }));

  it('finds the earliest day before today', () => {
    expect(earliestPastDay(['2026-11-26', null, '2026-11-20', '2026-11-24'], TODAY)).toBe('2026-11-20');
    expect(earliestPastDay(['2026-11-26', '2026-11-27', undefined], TODAY)).toBeNull();
  });

  it('runs changes to today at once and holds changes to a past day until confirmed', () => {
    const run = jest.fn();
    confirmPastDayEdit(todayKey(), run);
    expect(run).toHaveBeenCalledTimes(1);

    const past = jest.fn();
    const cancel = jest.fn();
    confirmPastDayEdit('2020-01-01', past, cancel);
    expect(past).not.toHaveBeenCalled();
    expect(usePastDayStore.getState().request?.date).toBe('2020-01-01');
    usePastDayStore.getState().settle(false);
    expect(past).not.toHaveBeenCalled();
    expect(cancel).toHaveBeenCalledTimes(1);

    confirmPastDayEdit('2020-01-01', past, cancel);
    usePastDayStore.getState().settle(true);
    expect(past).toHaveBeenCalledTimes(1);
    expect(usePastDayStore.getState().request).toBeNull();
  });
});
