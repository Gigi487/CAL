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
