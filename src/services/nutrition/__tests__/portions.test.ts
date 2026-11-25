import type { PortionContext } from '@/types/domain';
import { availableUnits, computePortion, convertAmount, defaultPortion, kgToLb, lbToKg, toBaseQuantity } from '../portions';

const yogurt: PortionContext = { basis: '100g', servingAmount: 125, servingLabel: 'vasetto', packageAmount: 500 };
const banana: PortionContext = { basis: '100g', pieceGrams: 120 };
const milk: PortionContext = { basis: '100ml', servingAmount: 250, density: 1.03 };
const oil: PortionContext = { basis: '100g', density: 0.92 };

describe('toBaseQuantity', () => {
  it('converts grams and kilograms', () => {
    expect(toBaseQuantity(150, 'g', yogurt)).toEqual({ baseQuantity: 150, approximate: false });
    expect(toBaseQuantity(0.2, 'kg', yogurt)?.baseQuantity).toBe(200);
  });

  it('converts servings, pieces and packages', () => {
    expect(toBaseQuantity(2, 'serving', yogurt)?.baseQuantity).toBe(250);
    expect(toBaseQuantity(1.5, 'piece', banana)?.baseQuantity).toBe(180);
    expect(toBaseQuantity(0.5, 'package', yogurt)?.baseQuantity).toBe(250);
  });

  it('returns null for units the food cannot resolve', () => {
    expect(toBaseQuantity(1, 'piece', yogurt)).toBeNull();
    expect(toBaseQuantity(1, 'serving', banana)).toBeNull();
    expect(toBaseQuantity(-1, 'g', banana)).toBeNull();
  });

  it('uses density between volume and mass', () => {
    // 1 tbsp of olive oil = 15 ml x 0.92 g/ml
    expect(toBaseQuantity(1, 'tbsp', oil)).toEqual({ baseQuantity: 13.8, approximate: false });
    // 103 g of milk on a 100 ml basis
    expect(toBaseQuantity(103, 'g', milk)?.baseQuantity).toBeCloseTo(100, 5);
  });

  it('flags conversions that assume 1 g/ml', () => {
    expect(toBaseQuantity(2, 'tsp', yogurt)).toEqual({ baseQuantity: 10, approximate: true });
  });
});

describe('convertAmount', () => {
  it('keeps the same food quantity across units', () => {
    expect(convertAmount(250, 'g', 'serving', yogurt)).toBe(2);
    expect(convertAmount(1, 'piece', 'g', banana)).toBe(120);
  });
});

describe('computePortion', () => {
  it('computes consumed nutrients from any unit', () => {
    const per100 = { energyKcal: 89, carbs: 22.8, protein: 1.1, fat: 0.3 };
    const r = computePortion(per100, 1, 'piece', banana);
    expect(r?.baseQuantity).toBe(120);
    expect(r?.nutrients.energyKcal).toBeCloseTo(106.8, 3);
  });
});

describe('availableUnits and defaults', () => {
  it('lists only units the food supports', () => {
    expect(availableUnits(banana)).toEqual(['g', 'piece', 'ml', 'tbsp', 'tsp']);
    expect(availableUnits(milk)).toEqual(['ml', 'g', 'serving', 'tbsp', 'tsp']);
  });

  it('prefers the last used portion, then piece, then serving', () => {
    expect(defaultPortion(banana, { amount: 2, unit: 'piece' })).toEqual({ amount: 2, unit: 'piece' });
    expect(defaultPortion(banana)).toEqual({ amount: 1, unit: 'piece' });
    expect(defaultPortion(yogurt)).toEqual({ amount: 1, unit: 'serving' });
    expect(defaultPortion({ basis: '100ml' })).toEqual({ amount: 100, unit: 'ml' });
  });
});

describe('body weight units', () => {
  it('round-trips kg and lb', () => {
    expect(kgToLb(70)).toBeCloseTo(154.32, 2);
    expect(lbToKg(kgToLb(81.3))).toBeCloseTo(81.3, 10);
  });
});
