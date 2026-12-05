import { buildExport } from '@/services/export';
import { buildFoodIndex, interpretMealText } from '@/services/meal-text';
import { seedGenericFoods } from '../seed';
import { createTestDatabase } from './test-db';

jest.mock('expo-file-system', () => ({}));
jest.mock('expo-sharing', () => ({}));

type Ctx = Awaited<ReturnType<typeof createTestDatabase>>;

async function setup(): Promise<Ctx> {
  const ctx = await createTestDatabase();
  ctx.repos.profile.ensureUser();
  seedGenericFoods(ctx.repos);
  return ctx;
}

const idOf = (ctx: Ctx, name: string) => ctx.repos.foods.findBySourceRef('generic', `generic:${name}`)!.id;
const NOW = new Date(2026, 11, 4, 13);

describe('regole imparate', () => {
  it('vale l’ultima correzione e ogni regola resta legata al suo alimento', async () => {
    const ctx = await setup();
    const olio = idOf(ctx, "Olio extravergine d'oliva");
    const patate = idOf(ctx, 'Patate');
    ctx.repos.rules.setVague('poco', "un po'", olio, 8);
    ctx.repos.rules.setVague('poco', "un po'", olio, 6);
    ctx.repos.rules.setVague('poco', "un po'", patate, 150);
    const rules = ctx.repos.rules.load();
    expect(rules.vague.get(`poco|${olio}`)).toBe(6);
    expect(rules.vague.get(`poco|${patate}`)).toBe(150);
    expect(ctx.repos.rules.count()).toBe(2);
  });

  it('tiene un solo abbinamento per parola: il nuovo sostituisce il vecchio', async () => {
    const ctx = await setup();
    const semplice = idOf(ctx, 'Cornetto semplice');
    const crema = idOf(ctx, 'Cornetto alla crema');
    ctx.repos.rules.setAlias('cornett', 'cornetto', semplice);
    ctx.repos.rules.setAlias('cornett', 'Cornetto', crema);
    const rules = ctx.repos.rules.load();
    expect(rules.alias.get('cornett')).toBe(crema);
    expect(ctx.repos.rules.count()).toBe(1);
  });

  it('il lettore delle frasi usa le regole salvate', async () => {
    const ctx = await setup();
    const crema = idOf(ctx, 'Cornetto alla crema');
    const zucchero = idOf(ctx, 'Zucchero');
    ctx.repos.rules.setAlias('cornett', 'cornetto', crema);
    ctx.repos.rules.setUnit('bustina', 'bustine', zucchero, 4);
    const index = buildFoodIndex(ctx.repos.foods.textFoods());
    const r = interpretMealText('un cornetto con due bustine di zucchero', index, ctx.repos.rules.load(), NOW);
    expect(r.rows.map((x) => x.food?.name)).toEqual(['Cornetto alla crema', 'Zucchero']);
    expect(r.rows[1]!.amount).toBe(8);
  });

  it('elenca le regole per alimento e si cancellano una, per alimento o tutte', async () => {
    const ctx = await setup();
    const pasta = idOf(ctx, 'Pasta di semola (cotta)');
    const olio = idOf(ctx, "Olio extravergine d'oliva");
    ctx.repos.rules.setPortion(pasta, 90);
    ctx.repos.rules.setAlias('past', 'pasta', pasta);
    ctx.repos.rules.setUnit('cucchiaio', 'cucchiaio', olio, 9);
    const groups = ctx.repos.rules.listByFood();
    expect(groups.map((g) => g.name)).toEqual(["Olio extravergine d'oliva", 'Pasta di semola (cotta)']);
    expect(groups[1]!.rules.map((r) => r.kind)).toEqual(['alias', 'portion']);

    ctx.repos.rules.delete(groups[1]!.rules[0]!.id);
    expect(ctx.repos.rules.count()).toBe(2);
    ctx.repos.rules.deleteForFood(olio);
    expect(ctx.repos.rules.listByFood().map((g) => g.name)).toEqual(['Pasta di semola (cotta)']);
    ctx.repos.rules.deleteAll();
    expect(ctx.repos.rules.count()).toBe(0);
  });

  it('scarta quantità impossibili e sparisce con l’alimento', async () => {
    const ctx = await setup();
    ctx.repos.rules.setPortion(idOf(ctx, 'Patate'), 0);
    ctx.repos.rules.setPortion(idOf(ctx, 'Patate'), Number.NaN);
    expect(ctx.repos.rules.count()).toBe(0);

    const mine = ctx.repos.foods.create({ name: 'Torta della nonna', basis: '100g', nutrients: { energyKcal: 350 }, source: 'user', isUserCreated: true });
    ctx.repos.rules.setPortion(mine, 120);
    ctx.repos.foods.delete(mine);
    expect(ctx.repos.rules.count()).toBe(0);
  });

  it('textFoods converte l’ultima quantità nell’unità base dell’alimento', async () => {
    const ctx = await setup();
    const uovo = idOf(ctx, 'Uovo intero');
    ctx.repos.foods.recordUsage(uovo, 2, 'piece', 'breakfast');
    ctx.repos.foods.recordUsage(uovo, 2, 'piece', 'breakfast');
    const f = ctx.repos.foods.textFoods().find((x) => x.id === uovo)!;
    expect(f.useCount).toBe(2);
    expect(f.lastBaseAmount).toBeCloseTo(2 * (f.pieceWeight ?? 0));
  });

  it('una stima resta stima nel diario finché non cambi la quantità', async () => {
    const ctx = await setup();
    const id = ctx.repos.diary.addEntry({
      date: '2026-12-04',
      mealType: 'lunch',
      name: 'Olio',
      amount: 5,
      unit: 'g',
      per100: { energyKcal: 884 },
      basis: '100g',
      dataSource: 'database',
      isEstimated: true,
    });
    ctx.repos.diary.updateEntry(id, { notes: 'a crudo' });
    expect(ctx.repos.diary.getEntry(id)!.isEstimated).toBe(true);
    ctx.repos.diary.updateEntry(id, { amount: 8 });
    expect(ctx.repos.diary.getEntry(id)!.isEstimated).toBe(false);
  });

  it('le regole finiscono nell’esportazione, in CSV e in JSON', async () => {
    const ctx = await setup();
    ctx.repos.rules.setVague('poco', "un po'", idOf(ctx, "Olio extravergine d'oliva"), 8);
    const csv = buildExport(ctx.repos, { format: 'csv', start: '2026-12-01', end: '2026-12-04' }).content;
    expect(csv).toContain('# regole_imparate');
    expect(csv).toContain("Olio extravergine d'oliva;;vague;poco;un po';8;g;");
    const json = JSON.parse(buildExport(ctx.repos, { format: 'json', start: '2026-12-01', end: '2026-12-04' }).content);
    expect(json.learnedRules).toEqual([expect.objectContaining({ food: "Olio extravergine d'oliva", kind: 'vague', word: 'poco', quantity: 8, unit: 'g' })]);
  });
});
