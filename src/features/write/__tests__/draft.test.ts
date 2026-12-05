import { buildFoodIndex, emptyRules, interpretMealText, type TextFood, type TextRules } from '@/services/meal-text';
import { genericTextFoods } from '@/services/meal-text/__tests__/fixtures';
import type { Food } from '@/types/domain';
import { defaultTemplateName, draftRows, entryFor, learnFrom, resolveMeal, rowIds, type RowEdit, type RuleWrite } from '../draft';

const foods = genericTextFoods();
const index = buildFoodIndex(foods);
const NOW = new Date(2026, 11, 4, 13);
const byName = (name: string) => foods.find((f) => f.name === name)!;

const read = (text: string, rules: TextRules = emptyRules()) => interpretMealText(text, index, rules, NOW);
const draft = (text: string, edits: Record<string, RowEdit> = {}, rules: TextRules = emptyRules()) => draftRows(read(text, rules), new Map(Object.entries(edits)), rules);

/** The rules a set of writes leaves behind, as the repository would load them. */
function apply(writes: RuleWrite[], rules = emptyRules()): TextRules {
  for (const w of writes) {
    if (w.kind === 'alias') rules.alias.set(w.key, w.foodId);
    if (w.kind === 'portion') rules.portion.set(w.foodId, w.quantity);
    if (w.kind === 'vague') rules.vague.set(`${w.vague}|${w.foodId}`, w.quantity);
    if (w.kind === 'unit') rules.unit.set(`${w.unit}|${w.foodId}`, w.quantity);
  }
  return rules;
}

const asFood = (f: TextFood): Food =>
  ({ ...f, nutrients: { energyKcal: f.kcal100 }, valueSources: {}, isEstimated: false, recipeId: null, barcodes: [], isFavorite: false }) as unknown as Food;

describe('righe da confermare', () => {
  it('le modifiche restano sulla riga anche se la frase cambia', () => {
    const ids = rowIds(read('pasta e una mela').rows);
    expect(ids).toEqual(['past#0', 'mel#0']);
    const edits = { 'past#0': { typed: 120 } };
    const rows = draft('pasta, una mela e un caffè', edits);
    expect(rows.map((r) => [r.food?.name, r.amount])).toEqual([
      ['Pasta di semola (cotta)', 120],
      ['Mela', expect.any(Number)],
      ['Caffè espresso', expect.any(Number)],
    ]);
    expect(rows[0]!.estimated).toBe(false);
  });

  it('cambiando alimento la quantità si ricalcola per il nuovo alimento', () => {
    const rows = draft("un po' d'olio", { 'oli#0': { food: byName('Burro') } });
    expect(rows[0]!.food?.name).toBe('Burro');
    expect(rows[0]!.changedFood).toBe(true);
    expect(rows[0]!.amount).toBeGreaterThan(0);
    expect(rows[0]!.amount).toBe(rows[0]!.suggested);
  });

  it('poco, normale e tanto sono frazioni della porzione di quell’alimento', () => {
    const [plain] = draft('pasta');
    const [lot] = draft('pasta', { 'past#0': { chip: 'tanto' } });
    expect(lot!.amount).toBeCloseTo(plain!.portion * 1.5);
    expect(lot!.estimated).toBe(true);
    const [little] = draft("un po' d'olio", { 'oli#0': { chip: 'poco' } });
    expect(little!.amount).toBeCloseTo(little!.portion * 0.5);
  });

  it('una riga eliminata non torna', () => {
    expect(draft('pasta e una mela', { 'mel#0': { removed: true } }).map((r) => r.food?.name)).toEqual(['Pasta di semola (cotta)']);
  });
});

describe('cosa impara Cal', () => {
  it('dai grammi scritti sopra una stima, sempre per quell’alimento', () => {
    const cases: [string, string, number, Partial<RuleWrite>][] = [
      ["un po' d'olio", 'oli#0', 8, { kind: 'vague', vague: 'poco', written: "un po'", quantity: 8 }],
      ['due bustine di zucchero', 'zuccher#0', 8, { kind: 'unit', unit: 'bustina', written: 'bustine', quantity: 4 }],
      ['un piatto grande di pasta', 'past#0', 420, { kind: 'unit', unit: 'piatto', quantity: 300 }],
      ['pasta', 'past#0', 90, { kind: 'portion', quantity: 90 }],
      ['due uova', 'uov#0', 130, { kind: 'unit', unit: 'pezzo', quantity: 65 }],
    ];
    for (const [text, id, typed, rule] of cases) {
      const rows = draft(text, { [id]: { typed } });
      const writes = learnFrom(rows);
      expect(writes).toEqual([expect.objectContaining({ ...rule, foodId: rows[0]!.food!.id })]);
      // Next time the same sentence gives back exactly what the user typed.
      expect(read(text, apply(writes)).rows[0]!.amount).toBeCloseTo(typed, 5);
    }
  });

  it('non impara da misure esatte, dai pulsanti o da grammi uguali alla stima', () => {
    expect(learnFrom(draft('200 g di pasta', { 'past#0': { typed: 220 } }))).toEqual([]);
    expect(learnFrom(draft('pasta', { 'past#0': { chip: 'tanto' } }))).toEqual([]);
    const [row] = draft('pasta');
    expect(learnFrom(draft('pasta', { 'past#0': { typed: row!.amount } }))).toEqual([]);
  });

  it('un alimento scelto a mano diventa l’abbinamento delle parole scritte', () => {
    const crema = byName('Cornetto alla crema');
    const writes = learnFrom(draft('un cornetto', { 'cornett#0': { food: crema } }));
    expect(writes).toEqual([{ kind: 'alias', key: 'cornett', written: 'cornetto', foodId: crema.id }]);
    expect(read('due cornetti', apply(writes)).rows[0]!.food?.name).toBe('Cornetto alla crema');
  });

  it('una riga non trovata, risolta con la ricerca, insegna l’abbinamento', () => {
    const rows = draft('pollo al curry', { 'poll curry#0': { food: byName('Petto di pollo ai ferri') } });
    expect(rows[0]!.food?.name).toBe('Petto di pollo ai ferri');
    expect(learnFrom(rows)).toEqual([expect.objectContaining({ kind: 'alias', key: 'poll curry' })]);
  });
});

describe('diario e pasti abituali', () => {
  it('i pezzi interi restano pezzi, il resto va in grammi, le stime restano stime', () => {
    const ctx = { date: '2026-12-04', meal: 'breakfast' as const, time: null, lang: 'it' as const };
    const [eggs, oil] = draft("due uova e un po' d'olio");
    expect(entryFor(eggs!, asFood(eggs!.food!), ctx)).toMatchObject({ amount: 2, unit: 'piece', isEstimated: false });
    expect(entryFor(oil!, asFood(oil!.food!), ctx)).toMatchObject({ amount: 5, unit: 'g', isEstimated: true });
  });

  it('lo spuntino segue l’ora detta o quella attuale', () => {
    expect(resolveMeal('snack', null, new Date(2026, 11, 4, 10))).toBe('morning_snack');
    expect(resolveMeal('snack', '17:00', NOW)).toBe('afternoon_snack');
    expect(resolveMeal('snack', null, new Date(2026, 11, 4, 22))).toBe('evening_snack');
    expect(resolveMeal('lunch', null, NOW)).toBe('lunch');
    expect(resolveMeal(null, null, NOW)).toBeNull();
  });

  it('propone un nome breve per il pasto abituale', () => {
    expect(defaultTemplateName(['Pasta al pomodoro', 'Mela', 'Caffè espresso', 'Biscotti'])).toBe('Pasta al pomodoro, Mela, Caffè espresso');
    expect(defaultTemplateName(['Piadina farcita prosciutto e formaggio con rucola e pomodoro'])).toHaveLength(40);
  });
});
