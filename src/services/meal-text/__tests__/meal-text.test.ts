import { buildFoodIndex, emptyRules, interpretMealText, type TextFood, type TextRules } from '..';
import { parseMealText } from '../parse';
import { genericTextFoods } from './fixtures';

const foods = genericTextFoods();
const index = buildFoodIndex(foods);
const NOW = new Date(2026, 11, 4, 13); // venerdì 4 dicembre 2026, 13:00

const read = (text: string, rules: TextRules = emptyRules(), idx = index) => interpretMealText(text, idx, rules, NOW);
const names = (text: string) => read(text).rows.map((r) => (r.water ? 'ACQUA' : (r.food?.name ?? null)));
const amounts = (text: string) => read(text).rows.map((r) => Math.round(r.amount * 10) / 10);

describe('Passo 2: separa la frase copiando solo parole scritte', () => {
  it('restituisce alimento, quantità e unità come scritti', () => {
    const p = parseMealText("ieri a pranzo pasta con un po' d'olio, un po' di patate e mezzo cornetto con due bustine di zucchero", { now: NOW });
    expect(p.items.map((i) => [i.foodText, i.quantityText, i.unitText])).toEqual([
      ['pasta', null, null],
      ['olio', "un po'", null],
      ['patate', "un po'", null],
      ['cornetto', 'mezzo', null],
      ['zucchero', 'due', 'bustine'],
    ]);
    expect(p.meal).toBe('lunch');
    expect(p.dayOffset).toBe(-1);
  });

  it('riconosce giorni della settimana e orari', () => {
    expect(parseMealText('lunedì a cena pizza', { now: NOW }).dayOffset).toBe(-4);
    expect(parseMealText('venerdì una mela', { now: NOW }).dayOffset).toBe(0);
    expect(parseMealText('venerdì scorso una mela', { now: NOW }).dayOffset).toBe(-7);
    expect(parseMealText('alle 20 una pizza', { now: NOW }).meal).toBe('dinner');
    expect(parseMealText('verso le 8 e mezza un caffè', { now: NOW }).time).toBe('08:30');
  });

  it('scarta le parole che non sono cibo', () => {
    expect(read('ho mangiato').rows).toEqual([]);
    expect(read('boh, credo niente').rows.map((r) => r.written)).toEqual(['niente']);
  });

  it('non inventa numeri: "1,5" e "un etto e mezzo" restano quantità', () => {
    expect(amounts('1,5 litri di acqua')).toEqual([1500]);
    expect(amounts('due etti e mezzo di pasta')).toEqual([250]);
    expect(amounts('centocinquanta grammi di riso')).toEqual([150]);
  });
});

describe('Passo 3: abbina ogni alimento', () => {
  it('tiene interi i piatti che contengono "e" o numeri', () => {
    expect(names('pizza quattro formaggi')).toEqual(['Pizza quattro formaggi']);
    expect(names('spaghetti aglio olio e peperoncino')).toEqual(['Pasta aglio, olio e peperoncino']);
    expect(names('una piadina prosciutto e formaggio')).toEqual(['Piadina farcita prosciutto e formaggio']);
    expect(names('pasta e ceci')).toEqual(['Pasta e ceci']);
  });

  it('separa i cibi elencati senza virgole, come nella dettatura', () => {
    expect(names('pane burro e marmellata')).toEqual(['Pane comune', 'Burro', 'Confettura di frutta']);
    expect(names('pasta al pomodoro insalata mista e una mela')).toEqual(['Spaghetti al pomodoro', 'Insalata mista condita', 'Mela']);
  });

  it('non spezza un piatto sconosciuto in cibi a caso', () => {
    expect(names('pollo al curry')).toEqual([null]);
    expect(names('un gelato al pistacchio')).toEqual([null]);
  });

  it('capisce marche, sinonimi e refusi', () => {
    expect(names('una coca zero')).toEqual(['Bevanda tipo cola senza zucchero']);
    expect(names('un caffè senza zucchero')).toEqual(['Caffè espresso']);
    expect(names('un kebab')).toEqual(['Kebab (nel pane)']);
    expect(names('acqua tonica')).toEqual(['Acqua tonica']);
    expect(names('un bicchiere di acqua frizzante')).toEqual(['ACQUA']);
    expect(names('un uovo sodo')).toEqual(['Uovo sodo']);
    expect(names('penne all amatriciana')).toEqual(["Pasta all'amatriciana"]);
    expect(names('una brioches')).toEqual(['Cornetto semplice']);
    expect(names('yoghurt alla frutta')).toEqual(['Yogurt alla frutta']);
    expect(names('cornflakes')).toEqual(['Corn flakes']);
  });

  it('sceglie il cibo crudo quando si pesa, cotto quando si dice il piatto', () => {
    expect(names('100 g di riso')).toEqual(['Riso bianco (crudo)']);
    expect(names('un piatto di riso')).toEqual(['Riso bianco (cotto)']);
    expect(names('mezzo pacco di pasta')).toEqual(['Pasta di semola (cruda)']);
  });

  it('usa prima le regole imparate, poi gli alimenti personali, poi il database', () => {
    const crema = foods.find((f) => f.name === 'Cornetto alla crema')!;
    const rules = emptyRules();
    rules.alias.set('cornett', crema.id);
    expect(read('un cornetto', rules).rows[0]!.food?.name).toBe('Cornetto alla crema');
    expect(read('una brioche', rules).rows[0]!.food?.name).toBe('Cornetto alla crema');

    const mine: TextFood = { ...foods.find((f) => f.name === 'Pasta di semola (cotta)')!, id: 'mine', name: 'Pasta al pesto della nonna', source: 'user' };
    const idx = buildFoodIndex([...foods, mine]);
    expect(read('pasta al pesto della nonna', emptyRules(), idx).rows[0]!.food?.id).toBe('mine');
    expect(read('pasta', emptyRules(), idx).rows[0]!.food?.name).toBe('Pasta di semola (cotta)');
  });

  it('riconosce un pasto abituale chiamato per nome', () => {
    const idx = buildFoodIndex(foods, [
      { id: 't1', name: 'Colazione del lunedì', mealType: 'breakfast' },
      { id: 't2', name: 'Tramezzino tonno e uova', mealType: null },
    ]);
    const r = interpretMealText('la mia solita colazione del lunedì', idx, emptyRules(), NOW);
    expect(r.rows.map((x) => x.template?.id)).toEqual(['t1']);
    expect(r.meal).toBe('breakfast');
    const r2 = interpretMealText('a pranzo tramezzino tonno e uova', idx, emptyRules(), NOW);
    expect(r2.rows.map((x) => x.template?.id)).toEqual(['t2']);
    expect(r2.meal).toBe('lunch');
    // Without the template, "colazione" and "solita" are not foods: nothing to log.
    expect(read('la mia solita colazione').rows).toEqual([]);
  });
});

describe("Passo 4: grammi sempre per quell'alimento", () => {
  it('la stessa parola vaga dà quantità diverse su alimenti diversi', () => {
    expect(amounts("un po' d'olio")).toEqual([5]);
    expect(amounts("un po' di patate")).toEqual([85]);
    expect(amounts("un po' di parmigiano")).toEqual([5]);
  });

  it('usa le unità con il peso di quel cibo', () => {
    expect(amounts("un cucchiaio d'olio")).toEqual([10]);
    expect(amounts('un cucchiaio di zucchero')).toEqual([12.8]);
    expect(amounts('una bustina di zucchero')).toEqual([5]);
    expect(amounts('un cornetto')).toEqual([55]);
    expect(amounts("un filo d'olio")).toEqual([5]);
    expect(amounts("q.b. d'olio")).toEqual([5]);
    expect(amounts('una noce di burro')).toEqual([10]);
    expect(amounts('mezzo litro di latte')).toEqual([500]);
    expect(amounts('una bottiglia di vino rosso')).toEqual([750]);
    expect(amounts('un pizzico di sale')).toEqual([1]);
  });

  it('applica le regole imparate solo a quel cibo', () => {
    const olio = foods.find((f) => f.name === "Olio extravergine d'oliva")!;
    const patate = foods.find((f) => f.name === 'Patate')!;
    const rules = emptyRules();
    rules.vague.set(`poco|${olio.id}`, 8);
    rules.unit.set(`bustina|${foods.find((f) => f.name === 'Zucchero')!.id}`, 4);
    rules.portion.set(patate.id, 250);
    expect(read("un po' d'olio", rules).rows[0]!.amount).toBe(8);
    expect(read("un po' di patate", rules).rows[0]!.amount).toBe(125); // metà della porzione abituale
    expect(read('patate', rules).rows[0]!.amount).toBe(250);
    expect(read('due bustine di zucchero', rules).rows[0]!.amount).toBe(8);
  });

  it('segna come stima solo ciò che Cal ha indovinato', () => {
    const rows = read("200 g di pasta, due uova, un po' d'olio e una mela").rows;
    expect(rows.map((r) => r.estimated)).toEqual([false, false, true, false]);
    expect(read('circa 200 g di pasta').rows[0]!.estimated).toBe(true);
    expect(read('pasta').rows[0]!.estimated).toBe(true);
  });

  it("l'acqua va nel registro dell'acqua", () => {
    const r = read("due bicchieri d'acqua").rows[0]!;
    expect(r.water).toBe(true);
    expect(r.amount).toBe(400);
  });
});
