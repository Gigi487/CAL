import type { WeightEntry } from '@/types/domain';
import { addDays, diffDays, fromDateKey, startOfWeek, toDateKey } from '@/utils/date';

/**
 * What the Peso screen draws, computed apart from the screen so it can be tested:
 * which periods the data can fill, the time window of the chart, where the average
 * line breaks, the change over the period and the weekly groups of the history.
 */

export type WeightPeriod = 30 | 90 | 365 | 'all';
export const WEIGHT_PERIODS: readonly WeightPeriod[] = [30, 90, 365, 'all'];

/** The narrowest window the chart draws, so two weighings a day apart never fill the whole width. */
export const MIN_WINDOW_DAYS = 7;
/** Longer pauses between weighings break the average line instead of bridging them with a straight segment. */
export const LINE_GAP_DAYS = 28;

/**
 * Periods the data can fill: a trailing window is offered only when the first weighing
 * is older than the window, so no choice opens on an empty chart. "all" is always there;
 * a list of one means there is nothing to choose.
 */
export function availablePeriods(firstDate: string | null, today: string): WeightPeriod[] {
  if (!firstDate) return ['all'];
  const span = diffDays(today, firstDate) + 1;
  return WEIGHT_PERIODS.filter((p) => p === 'all' || span > p);
}

/** Three months when the data reaches that far, otherwise everything there is. */
export function defaultPeriod(available: readonly WeightPeriod[]): WeightPeriod {
  return available.includes(90) ? 90 : 'all';
}

export interface WeightWindow {
  start: string;
  end: string;
}

/**
 * The chart's time window. A trailing period ends today (or on a later weighing). "all"
 * starts on the first weighing and ends today, unless the quiet stretch since the last
 * weighing would be longer than the data itself: then it ends with the data, so a few
 * old weighings are not pushed into a corner. Never narrower than a week; a short span
 * of data sits in the middle of its week.
 */
export function windowFor(period: WeightPeriod, firstDate: string, lastDate: string, today: string): WeightWindow {
  const latest = lastDate > today ? lastDate : today;
  let start: string;
  let end: string;
  if (period === 'all') {
    const idle = diffDays(today, lastDate);
    start = firstDate;
    end = idle > Math.max(diffDays(lastDate, firstDate), MIN_WINDOW_DAYS - 1) ? lastDate : latest;
  } else {
    end = latest;
    start = addDays(end, -(period - 1));
  }
  const days = diffDays(end, start) + 1;
  if (days < MIN_WINDOW_DAYS) {
    start = addDays(start, -Math.floor((MIN_WINDOW_DAYS - days) / 2));
    end = addDays(start, MIN_WINDOW_DAYS - 1);
    if (end > latest) {
      start = addDays(start, -diffDays(end, latest));
      end = latest;
    }
  }
  return { start, end };
}

export const inWindow = (date: string, w: WeightWindow) => date >= w.start && date <= w.end;

/** Consecutive runs of the average line; a pause longer than `gapDays` starts a new run. */
export function lineRuns<T extends { date: string }>(points: readonly T[], gapDays = LINE_GAP_DAYS): T[][] {
  const runs: T[][] = [];
  for (const p of points) {
    const run = runs[runs.length - 1];
    const prev = run?.[run.length - 1];
    if (prev && diffDays(p.date, prev.date) <= gapDays) run.push(p);
    else runs.push([p]);
  }
  return runs;
}

/** A 7-day average and how many days of weighings it holds. */
export interface AveragePoint {
  date: string;
  value: number;
  count: number;
}

/**
 * The first average that holds a full week's worth of weighings for this stretch: up to
 * three, but never more than the densest week in it, so someone who weighs once a week
 * still gets a line. Right after a pause the first values average a single weighing and
 * would draw a spike that nobody's weight made.
 */
function firstSettled<T extends AveragePoint>(points: readonly T[]): number {
  const need = Math.min(3, Math.max(0, ...points.map((p) => p.count)));
  return Math.max(0, points.findIndex((p) => p.count >= need));
}

/** The average line's runs, each starting once its average has settled. */
export function averageRuns<T extends AveragePoint>(points: readonly T[], gapDays = LINE_GAP_DAYS): T[][] {
  return lineRuns(points, gapDays).map((run) => run.slice(firstSettled(run)));
}

export interface PeriodChange {
  from: AveragePoint;
  to: AveragePoint;
  deltaKg: number;
  /** Change per week over the days between the two averages. */
  perWeekKg: number;
}

/**
 * Change of the moving average across the window, from its first settled value to its
 * last. Under a week apart there is no change to state: it would only be a daily swing.
 */
export function periodChange(average: readonly AveragePoint[], w: WeightWindow): PeriodChange | null {
  const inside = average.filter((a) => inWindow(a.date, w));
  if (inside.length < 2) return null;
  const from = inside[firstSettled(inside)];
  const to = inside[inside.length - 1];
  const days = diffDays(to.date, from.date);
  if (days < 7) return null;
  const deltaKg = to.value - from.value;
  return { from, to, deltaKg, perWeekKg: (deltaKg / days) * 7 };
}

export interface WeightWeek {
  /** Monday of the week. */
  start: string;
  end: string;
  /** Newest first. */
  entries: WeightEntry[];
  /** Plain mean of the weighings listed under the week. */
  averageKg: number;
}

/** Weighings grouped by calendar week (Monday to Sunday), newest week first. */
export function groupByWeek(entries: readonly WeightEntry[]): WeightWeek[] {
  const weeks = new Map<string, WeightEntry[]>();
  const newestFirst = [...entries].sort((a, b) => b.date.localeCompare(a.date) || (b.time ?? '').localeCompare(a.time ?? ''));
  for (const e of newestFirst) {
    const key = startOfWeek(e.date);
    const list = weeks.get(key);
    if (list) list.push(e);
    else weeks.set(key, [e]);
  }
  return [...weeks.entries()].map(([start, list]) => ({
    start,
    end: addDays(start, 6),
    entries: list,
    averageKg: list.reduce((a, e) => a + e.weightKg, 0) / list.length,
  }));
}

export interface TimeTick {
  /** The tick's day. */
  date: string;
  primary: string;
  secondary?: string | null;
  /** The lower line shows only where the group changes from the tick before (month, year). */
  group?: string;
  /** Today: always kept, set in strong ink. */
  strong?: boolean;
}

/** The first of the month `offset` months after the one holding `key`. */
const monthStart = (key: string, offset = 0) => {
  const d = fromDateKey(key);
  return toDateKey(new Date(d.getFullYear(), d.getMonth() + offset, 1, 12));
};

/**
 * Time axis. Under ten days: every day. Up to six weeks: every seventh day counted back from
 * the end, with the month where it changes. Longer: the first of each month, with the year
 * where it changes. Today, when the window holds it, is always a tick.
 */
export function timeTicks(w: WeightWindow, today: string, locale: string, todayWord: string): TimeTick[] {
  const month = (d: string) => fromDateKey(d).toLocaleDateString(locale, { month: 'short' }).replace('.', '');
  const day = (d: string) => String(fromDateKey(d).getDate());
  const out: TimeTick[] = [];
  const span = diffDays(w.end, w.start);
  if (span <= 45) {
    // A week or so: every day (the chart thins what would touch); otherwise every seventh.
    const step = span < 10 ? 1 : 7;
    for (let d = w.end; d >= w.start; d = addDays(d, -step)) {
      out.push(d === today ? { date: d, primary: todayWord, strong: true } : { date: d, primary: day(d), secondary: month(d), group: d.slice(0, 7) });
    }
    return out.reverse();
  }
  for (let m = monthStart(w.start) < w.start ? monthStart(w.start, 1) : w.start; m <= w.end; m = monthStart(m, 1)) {
    out.push({ date: m, primary: month(m), secondary: m.slice(0, 4), group: m.slice(0, 4) });
  }
  if (inWindow(today, w)) out.push({ date: today, primary: todayWord, strong: true });
  return out;
}
