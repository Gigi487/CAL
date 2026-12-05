import { formatNumber, italianArticle, niceRange, niceScale } from '../number';
import { parseLocaleNumber } from '../text';
import { addDays, dateRange, isValidDateKey, isValidTimeKey, startOfWeek, toDateKey } from '../date';

describe('formatNumber', () => {
  it('groups thousands and uses the local decimal mark', () => {
    expect(formatNumber(2400, 'it')).toBe('2.400');
    expect(formatNumber(1850.4, 'it')).toBe('1.850');
    expect(formatNumber(12.5, 'it', 1)).toBe('12,5');
    expect(formatNumber(12.0, 'it', 1)).toBe('12');
    expect(formatNumber(1234567.891, 'en', 2)).toBe('1,234,567.89');
    expect(formatNumber(-0.04, 'it', 1)).toBe('0');
    expect(formatNumber(-1.25, 'it', 1)).toBe('-1,3');
  });
});

describe('parseLocaleNumber', () => {
  it('reads Italian and English notation', () => {
    expect(parseLocaleNumber('12,5')).toBe(12.5);
    expect(parseLocaleNumber('1.250,5')).toBe(1250.5);
    expect(parseLocaleNumber('1,250.5')).toBe(1250.5);
    expect(parseLocaleNumber('abc')).toBeNull();
    expect(parseLocaleNumber('')).toBeNull();
  });
});

describe('dates', () => {
  it('uses local calendar keys', () => {
    expect(toDateKey(new Date(2026, 10, 24, 23, 59))).toBe('2026-11-24');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(dateRange('2026-02-27', '2026-03-02')).toEqual(['2026-02-27', '2026-02-28', '2026-03-01', '2026-03-02']);
    expect(startOfWeek('2026-11-26')).toBe('2026-11-23');
    expect(isValidDateKey('2026-02-30')).toBe(false);
    expect(isValidTimeKey('24:00')).toBe(false);
    expect(isValidTimeKey('07:45')).toBe(true);
  });
});

describe('niceScale', () => {
  it('keeps the axis just above the data with round steps', () => {
    expect(niceScale(2520)).toEqual({ max: 3000, ticks: [0, 1000, 2000, 3000] });
    expect(niceScale(113.4)).toEqual({ max: 150, ticks: [0, 50, 100, 150] });
    expect(niceScale(30)).toEqual({ max: 30, ticks: [0, 10, 20, 30] });
  });

  it('never returns an empty axis', () => {
    expect(niceScale(0)).toEqual({ max: 1, ticks: [0, 1] });
    expect(niceScale(Number.NaN).max).toBe(1);
  });
});

describe('niceRange', () => {
  it('frames body weight on round values with some air', () => {
    expect(niceRange(72.4, 72.9, 1)).toEqual({ min: 72, max: 73.5, ticks: [72, 72.5, 73, 73.5] });
    expect(niceRange(68.2, 81.7, 1)).toEqual({ min: 65, max: 85, ticks: [65, 70, 75, 80, 85] });
  });

  it('keeps a minimum span for a flat series', () => {
    const r = niceRange(72, 72, 1);
    expect(r.max - r.min).toBeGreaterThanOrEqual(1);
    expect(r.min).toBeLessThan(72);
    expect(r.max).toBeGreaterThan(72);
  });

  it('never returns an empty axis', () => {
    expect(niceRange(Infinity, -Infinity)).toEqual({ min: 0, max: 1, ticks: [0, 1] });
  });
});

describe('italianArticle', () => {
  it("elide l'articolo davanti ai numeri che si leggono con una vocale", () => {
    expect([1, 8, 11, 18, 23, 80, 89, 100, 1.5, 8.4].map(italianArticle)).toEqual([
      "l'", "l'", "l'", 'il ', 'il ', "l'", "l'", 'il ', "l'", "l'",
    ]);
  });
});
