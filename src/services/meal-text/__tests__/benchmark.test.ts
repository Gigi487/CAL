import { buildFoodIndex, emptyRules, interpretMealText, type MealTextResult } from '..';
import { genericTextFoods } from './fixtures';
import { DEV_SENTENCES, USER_SENTENCES, WATER, type GoldSentence } from './sentences';

/**
 * Prototype measure (MIGLIORAMENTI.txt, section 4): share of sentences understood in
 * full (every food, every amount in range, meal and day) and foods Cal made up.
 * Threshold agreed with the user: at least 90% fully right, no invented foods.
 */

const index = buildFoodIndex(genericTextFoods());
const rules = emptyRules();

interface Verdict {
  ok: boolean;
  invented: number;
  problems: string[];
}

function judge(gold: GoldSentence, got: MealTextResult): Verdict {
  const problems: string[] = [];
  let invented = 0;
  if ((gold.meal ?? null) !== got.meal) problems.push(`pasto ${got.meal} invece di ${gold.meal ?? null}`);
  if ((gold.day ?? null) !== got.dayOffset) problems.push(`giorno ${got.dayOffset} invece di ${gold.day ?? null}`);
  if (got.rows.length !== gold.items.length) {
    problems.push(`${got.rows.length} righe invece di ${gold.items.length}: ${got.rows.map((r) => r.written).join(' | ')}`);
    invented += Math.max(0, got.rows.filter((r) => r.food).length - gold.items.filter((g) => g.food).length);
  }
  gold.items.forEach((g, k) => {
    const row = got.rows[k];
    if (!row) return;
    const name = row.water ? WATER : (row.food?.name ?? null);
    const accepted: (string | null)[] = g.food == null ? [null] : typeof g.food === 'string' ? [g.food] : [...g.food];
    if (!accepted.includes(name)) {
      problems.push(`"${row.written}" → ${name ?? 'non trovato'} invece di ${accepted.join(' / ') || 'non trovato'}`);
      if (g.food == null && name != null) invented++;
      return;
    }
    if (g.food == null || g.amount == null) return;
    const [min, max] = typeof g.amount === 'number' ? [g.amount * 0.99, g.amount * 1.01] : g.amount;
    if (row.amount < min - 1e-9 || row.amount > max + 1e-9) {
      problems.push(`"${row.written}" ${Math.round(row.amount * 10) / 10} fuori da [${min}, ${max}]`);
    }
  });
  return { ok: problems.length === 0, invented, problems };
}

function run(set: GoldSentence[]) {
  const verdicts = set.map((g) => ({ text: g.text, ...judge(g, interpretMealText(g.text, index, rules, new Date(2026, 11, 4, 13))) }));
  const right = verdicts.filter((v) => v.ok).length;
  return { verdicts, right, share: right / set.length, invented: verdicts.reduce((a, v) => a + v.invented, 0) };
}

function report(label: string, r: ReturnType<typeof run>) {
  const lines = r.verdicts.filter((v) => !v.ok).map((v) => `  ✗ ${v.text}\n      ${v.problems.join('\n      ')}`);
  console.log(`${label}: ${r.right}/${r.verdicts.length} (${Math.round(r.share * 100)}%), inventati ${r.invented}\n${lines.join('\n')}`);
}

describe('Scrivi cosa hai mangiato: frasi di prova', () => {
  it('capisce per intero almeno il 90% delle frasi di sviluppo, senza inventare cibi', () => {
    const r = run(DEV_SENTENCES);
    report('Sviluppo', r);
    expect(r.invented).toBe(0);
    expect(r.share).toBeGreaterThanOrEqual(0.9);
  });

  it("capisce per intero almeno il 90% delle frasi dell'utente, senza inventare cibi", () => {
    const r = run(USER_SENTENCES);
    report('Utente', r);
    expect(r.invented).toBe(0);
    expect(r.share).toBeGreaterThanOrEqual(0.9);
  });
});
