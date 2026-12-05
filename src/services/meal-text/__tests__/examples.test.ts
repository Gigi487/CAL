import { buildFoodIndex, emptyRules, interpretMealText } from '..';
import { it as italian } from '@/i18n/it';
import { genericTextFoods } from './fixtures';

// The example sentences on the empty "Scrivi cosa hai mangiato" screen must read well.
const index = buildFoodIndex(genericTextFoods());
const read = (text: string) => interpretMealText(text, index, emptyRules(), new Date(2026, 11, 4, 9));

describe('frasi di esempio della schermata', () => {
  it('le capisce tutte, con pasto e giorno', () => {
    const { a, b, c } = italian.write.examples;
    expect(read(a).rows.map((r) => [r.food?.name, Math.round(r.amount)])).toEqual([
      ['Fette biscottate', 18],
      ['Confettura di frutta', 10],
      ['Cappuccino', 150],
    ]);
    const lunch = read(b);
    expect(lunch.meal).toBe('lunch');
    expect(lunch.rows.map((r) => r.food?.name)).toEqual(['Spaghetti al pomodoro', 'Insalata mista condita', 'Mela']);
    const dinner = read(c);
    expect([dinner.meal, dinner.dayOffset]).toEqual(['dinner', -1]);
    expect(dinner.rows.map((r) => [r.food?.name, Math.round(r.amount)])).toEqual([
      ['Pizza margherita', 330],
      ['Birra chiara', 400],
    ]);
  });
});
