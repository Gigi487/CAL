import type { WeightEntry } from '@/types/domain';
import { availablePeriods, averageRuns, defaultPeriod, groupByWeek, lineRuns, MIN_WINDOW_DAYS, periodChange, timeTicks, windowFor } from '../trend';
import { diffDays } from '@/utils/date';

const w = (date: string, weightKg: number, time: string | null = null): WeightEntry => ({ id: `${date}-${time ?? ''}-${weightKg}`, date, time, weightKg, notes: null });

describe('availablePeriods', () => {
  it('offers only the windows the first weighing is older than, and always "all"', () => {
    expect(availablePeriods(null, '2026-12-04')).toEqual(['all']);
    expect(availablePeriods('2026-11-24', '2026-12-04')).toEqual(['all']);
    expect(availablePeriods('2026-10-01', '2026-12-04')).toEqual([30, 'all']);
    expect(availablePeriods('2026-06-01', '2026-12-04')).toEqual([30, 90, 'all']);
    expect(availablePeriods('2025-06-01', '2026-12-04')).toEqual([30, 90, 365, 'all']);
  });

  it('defaults to three months when they are full, otherwise to everything', () => {
    expect(defaultPeriod(['all'])).toBe('all');
    expect(defaultPeriod([30, 'all'])).toBe('all');
    expect(defaultPeriod([30, 90, 365, 'all'])).toBe(90);
  });
});

describe('windowFor', () => {
  it('ends today and starts where the period does', () => {
    expect(windowFor(30, '2026-01-01', '2026-12-03', '2026-12-04')).toEqual({ start: '2026-11-05', end: '2026-12-04' });
  });

  it('starts on the first weighing for "all" and runs to today while the data fills the chart', () => {
    expect(windowFor('all', '2026-06-01', '2026-11-25', '2026-12-04')).toEqual({ start: '2026-06-01', end: '2026-12-04' });
  });

  it('ends with the data when a few weighings are older than they are long, centred in a week', () => {
    expect(windowFor('all', '2026-11-24', '2026-11-25', '2026-12-04')).toEqual({ start: '2026-11-22', end: '2026-11-28' });
  });

  it('is never narrower than a week and never runs past today', () => {
    const win = windowFor('all', '2026-12-03', '2026-12-04', '2026-12-04');
    expect(diffDays(win.end, win.start) + 1).toBe(MIN_WINDOW_DAYS);
    expect(win.end).toBe('2026-12-04');
  });
});

describe('lineRuns', () => {
  it('breaks the average line across long pauses', () => {
    const pts = ['2026-09-01', '2026-09-03', '2026-10-15', '2026-10-16'].map((date) => ({ date, value: 70 }));
    expect(lineRuns(pts).map((r) => r.map((p) => p.date))).toEqual([
      ['2026-09-01', '2026-09-03'],
      ['2026-10-15', '2026-10-16'],
    ]);
  });
});

describe('averageRuns', () => {
  it('starts a run once its average holds three days of weighings', () => {
    const pts = [
      { date: '2026-09-25', value: 75.8, count: 1 },
      { date: '2026-09-26', value: 76.2, count: 2 },
      { date: '2026-09-27', value: 76.4, count: 3 },
      { date: '2026-09-28', value: 76.3, count: 4 },
    ];
    expect(averageRuns(pts)[0].map((p) => p.date)).toEqual(['2026-09-27', '2026-09-28']);
  });

  it('keeps every point for someone who weighs once a week', () => {
    const pts = ['2026-10-01', '2026-10-08', '2026-10-15'].map((date) => ({ date, value: 70, count: 1 }));
    expect(averageRuns(pts)[0]).toHaveLength(3);
  });
});

describe('periodChange', () => {
  const win = { start: '2026-11-05', end: '2026-12-04' };

  it('compares the first settled and the last average inside the window', () => {
    const avg = [
      { date: '2026-10-01', value: 75, count: 3 },
      { date: '2026-11-08', value: 74.9, count: 1 },
      { date: '2026-11-09', value: 74.7, count: 2 },
      { date: '2026-11-10', value: 74.5, count: 3 },
      { date: '2026-11-24', value: 74, count: 3 },
    ];
    const ch = periodChange(avg, win);
    expect(ch?.from.date).toBe('2026-11-10');
    expect(ch?.deltaKg).toBeCloseTo(-0.5, 5);
    expect(ch?.perWeekKg).toBeCloseTo(-0.25, 5);
  });

  it('states no change between averages less than a week apart', () => {
    expect(periodChange([{ date: '2026-11-24', value: 74, count: 1 }], win)).toBeNull();
    expect(
      periodChange(
        [
          { date: '2026-11-24', value: 72.9, count: 1 },
          { date: '2026-11-25', value: 72.65, count: 2 },
        ],
        win,
      ),
    ).toBeNull();
  });
});

describe('groupByWeek', () => {
  it('groups Monday to Sunday, newest first, with the plain mean of each week', () => {
    const weeks = groupByWeek([w('2026-11-23', 73), w('2026-11-29', 72), w('2026-11-30', 71.5), w('2026-12-02', 71.2, '07:30')]);
    expect(weeks.map((x) => x.start)).toEqual(['2026-11-30', '2026-11-23']);
    expect(weeks[0].entries.map((e) => e.date)).toEqual(['2026-12-02', '2026-11-30']);
    expect(weeks[1].averageKg).toBeCloseTo(72.5, 5);
  });
});

describe('timeTicks', () => {
  it('ticks every seventh day back from today in short windows, today in strong ink', () => {
    const ticks = timeTicks({ start: '2026-11-05', end: '2026-12-04' }, '2026-12-04', 'it-IT', 'oggi');
    expect(ticks.map((t) => t.date)).toEqual(['2026-11-06', '2026-11-13', '2026-11-20', '2026-11-27', '2026-12-04']);
    expect(ticks[ticks.length - 1]).toMatchObject({ primary: 'oggi', strong: true });
  });

  it('ticks every day in a week-long window that ends before today', () => {
    const ticks = timeTicks({ start: '2026-11-22', end: '2026-11-28' }, '2026-12-04', 'it-IT', 'oggi');
    expect(ticks).toHaveLength(7);
    expect(ticks.some((t) => t.strong)).toBe(false);
  });

  it('ticks the first of each month in long windows, plus today', () => {
    const ticks = timeTicks({ start: '2026-09-05', end: '2026-12-04' }, '2026-12-04', 'it-IT', 'oggi');
    expect(ticks.map((t) => t.date)).toEqual(['2026-10-01', '2026-11-01', '2026-12-01', '2026-12-04']);
  });
});
