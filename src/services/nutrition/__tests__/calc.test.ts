import {
  atwaterKcal,
  completeNutrients,
  goalProgress,
  isPartialSum,
  macroEnergySplit,
  nutrientDensity,
  scaleNutrients,
  sumNutrients,
  toPer100,
} from '../calc';

describe('scaleNutrients', () => {
  it('applies value per 100 g x quantity / 100 (brief example, 150 g)', () => {
    const per100 = { energyKcal: 250, protein: 20, carbs: 30, fat: 10 };
    expect(scaleNutrients(per100, 150)).toMatchObject({ energyKcal: 375, protein: 30, carbs: 45, fat: 15 });
  });

  it('keeps unknown values unknown instead of turning them into zero', () => {
    const out = scaleNutrients({ energyKcal: 100, fiber: null }, 50);
    expect(out.energyKcal).toBe(50);
    expect(out.fiber).toBeNull();
    expect(out.salt).toBeUndefined();
  });

  it('handles zero and invalid quantities', () => {
    expect(scaleNutrients({ energyKcal: 100 }, 0).energyKcal).toBe(0);
    expect(scaleNutrients({ energyKcal: 100 }, -5)).toEqual({});
    expect(scaleNutrients({ energyKcal: 100 }, Number.NaN)).toEqual({});
  });

  it('supports a non-100 reference', () => {
    expect(scaleNutrients({ energyKcal: 120 }, 90, 30).energyKcal).toBe(360);
  });
});

describe('toPer100', () => {
  it('converts per-serving values to per 100 g', () => {
    expect(toPer100({ energyKcal: 140, protein: 3 }, 28)).toMatchObject({ energyKcal: 500, protein: 10.714 });
  });
});

describe('sumNutrients', () => {
  it('sums known values and reports unknown when nobody declares a nutrient', () => {
    const total = sumNutrients([
      { energyKcal: 100, fiber: 2 },
      { energyKcal: 250.5, fiber: null },
    ]);
    expect(total.energyKcal).toBe(350.5);
    expect(total.fiber).toBe(2);
    expect(total.cholesterol).toBeNull();
  });

  it('flags partial sums', () => {
    const list = [{ fiber: 2 }, { fiber: null }];
    expect(isPartialSum(list, 'fiber')).toBe(true);
    expect(isPartialSum([{ fiber: 1 }, { fiber: 3 }], 'fiber')).toBe(false);
  });
});

describe('completeNutrients', () => {
  it('derives kcal from kJ and salt from sodium, marking them calculated', () => {
    const { values, sources } = completeNutrients({ energyKj: 1046, sodium: 400 }, { energyKj: 'label', sodium: 'label' });
    expect(values.energyKcal).toBeCloseTo(250, 0);
    expect(values.salt).toBe(1);
    expect(sources.energyKcal).toBe('calculated');
    expect(sources.salt).toBe('calculated');
    expect(sources.energyKj).toBe('label');
  });

  it('never overwrites declared values', () => {
    const { values } = completeNutrients({ energyKcal: 251, energyKj: 1046 });
    expect(values.energyKcal).toBe(251);
  });

  it('estimates energy from macros only when asked', () => {
    expect(completeNutrients({ protein: 10, carbs: 20, fat: 5 }).values.energyKcal).toBeUndefined();
    const derived = completeNutrients({ protein: 10, carbs: 20, fat: 5 }, {}, { deriveEnergyFromMacros: true });
    expect(derived.values.energyKcal).toBe(165);
    expect(derived.sources.energyKcal).toBe('calculated');
  });
});

describe('energy helpers', () => {
  it('computes Atwater energy with the EU fibre factor', () => {
    expect(atwaterKcal({ protein: 10, carbs: 50, fat: 10, fiber: 5 })).toBe(340);
    expect(atwaterKcal({})).toBeNull();
  });

  it('splits energy by macro', () => {
    const split = macroEnergySplit({ protein: 25, carbs: 50, fat: 11.111 });
    expect(split.protein + split.carbs + split.fat).toBeCloseTo(1, 5);
    expect(split.carbs).toBeCloseTo(0.5, 2);
  });

  it('reports nutrient density per 100 kcal', () => {
    expect(nutrientDensity({ energyKcal: 200, protein: 20, fiber: 4 })).toEqual({ proteinPer100Kcal: 10, fiberPer100Kcal: 2 });
    expect(nutrientDensity({ energyKcal: 0 })).toBeNull();
  });
});

describe('goalProgress', () => {
  it('computes remaining and percent (1.850 / 2.400 kcal)', () => {
    expect(goalProgress(1850, 2400)).toMatchObject({ remaining: 550, over: 0, percent: 77 });
  });

  it('reports overshoot neutrally without negative remaining', () => {
    expect(goalProgress(2600, 2400)).toMatchObject({ remaining: 0, over: 200, percent: 108 });
  });

  it('handles missing targets', () => {
    expect(goalProgress(500, 0)).toMatchObject({ ratio: 0, percent: 0, remaining: 0 });
    expect(goalProgress(null, 2000)).toMatchObject({ consumed: 0, remaining: 2000 });
  });
});
