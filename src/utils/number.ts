/**
 * Deterministic number formatting (Hermes and Node ICU disagree on grouping
 * 4-digit numbers in Italian). Italian: 2.400 / 12,5 — English: 2,400 / 12.5.
 */
export function formatNumber(value: number, lang: 'it' | 'en', maxDecimals = 0): string {
  if (!Number.isFinite(value)) return '–';
  const factor = 10 ** maxDecimals;
  const rounded = Math.round(Math.abs(value) * factor) / factor;
  let [int, dec = ''] = rounded.toFixed(maxDecimals).split('.');
  dec = dec.replace(/0+$/, '');
  const group = lang === 'it' ? '.' : ',';
  const decimal = lang === 'it' ? ',' : '.';
  int = int.replace(/\B(?=(\d{3})+(?!\d))/g, group);
  const sign = value < 0 && (Number(int.replace(/\D/g, '')) > 0 || dec) ? '-' : '';
  return `${sign}${int}${dec ? decimal + dec : ''}`;
}

/** Round axis: 3-4 intervals of a 1/2/2.5/5 step, the top just above the data. */
export function niceScale(v: number): { max: number; ticks: number[] } {
  if (!(v > 0)) return { max: 1, ticks: [0, 1] };
  const rough = v / 3;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const n = rough / pow;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * pow;
  const max = Math.ceil(v / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let t = 0; t <= max + step / 2; t += step) ticks.push(Math.round(t * 1000) / 1000);
  return { max, ticks };
}

/**
 * Round axis for values that do not start at zero (body weight): at least `minSpan`
 * wide so day-to-day noise is not blown up, a little air above and below the data,
 * and a handful of gridlines on a 1/2/5 step.
 */
export function niceRange(lo: number, hi: number, minSpan = 1): { min: number; max: number; ticks: number[] } {
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return { min: 0, max: 1, ticks: [0, 1] };
  const span = Math.max(hi - lo, minSpan, 1e-6);
  const mid = (lo + hi) / 2;
  const a = Math.min(lo, mid - span / 2) - span * 0.1;
  const b = Math.max(hi, mid + span / 2) + span * 0.1;
  const rough = (b - a) / 4;
  const pow = 10 ** Math.floor(Math.log10(rough));
  const n = rough / pow;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 5 ? 5 : 10) * pow;
  const min = Math.floor(a / step + 1e-9) * step;
  const max = Math.ceil(b / step - 1e-9) * step;
  const ticks: number[] = [];
  for (let t = min; t <= max + step / 2; t += step) ticks.push(Math.round(t * 1000) / 1000);
  return { min: Math.round(min * 1000) / 1000, max: Math.round(max * 1000) / 1000, ticks };
}

/** Italian elides the article before numbers read with a vowel: l'1%, l'8%, l'11%, l'80%. */
export function italianArticle(n: number): 'il ' | "l'" {
  const i = Math.floor(Math.abs(n));
  return i === 1 || i === 8 || i === 11 || (i >= 80 && i <= 89) || (i >= 800 && i <= 899) ? "l'" : 'il ';
}
