import {
  NUTRIENT_KEYS,
  type NutrientKey,
  type NutrientValues,
  type ValueSources,
} from '@/types/domain';

/**
 * The single place where nutrition numbers are computed. Screens never multiply
 * nutrients themselves: they call these functions so Home, Diary, recipes and
 * Progress always agree.
 */

export const KJ_PER_KCAL = 4.184;
/** EU Regulation 1169/2011, Annex I: salt = sodium x 2.5 */
export const SALT_PER_SODIUM = 2.5;

/** Atwater factors used by EU labelling (Annex XIV of Reg. 1169/2011). */
export const ENERGY_FACTORS = { protein: 4, carbs: 4, fat: 9, fiber: 2 } as const;

const isNum = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);

export const roundTo = (value: number, decimals = 2): number => {
  const f = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * f) / f;
};

/**
 * Value consumed = value per reference x quantity / reference.
 * Unknown values stay unknown (null) instead of becoming 0.
 */
export function scaleNutrients(
  perReference: NutrientValues,
  quantity: number,
  referenceAmount = 100,
): NutrientValues {
  const out: NutrientValues = {};
  if (!(referenceAmount > 0) || !Number.isFinite(quantity) || quantity < 0) return out;
  const factor = quantity / referenceAmount;
  for (const key of NUTRIENT_KEYS) {
    const v = perReference[key];
    out[key] = isNum(v) ? roundTo(v * factor, 3) : v === null ? null : undefined;
  }
  return out;
}

/** Converts values declared for `fromQuantity` (e.g. one 30 g serving) to per-100. */
export function toPer100(values: NutrientValues, fromQuantity: number): NutrientValues {
  if (!(fromQuantity > 0)) return {};
  return scaleNutrients(values, 100, fromQuantity);
}

/** Sums lists of values. A nutrient is known in the sum if at least one item declares it. */
export function sumNutrients(list: readonly NutrientValues[]): NutrientValues {
  const out: NutrientValues = {};
  for (const key of NUTRIENT_KEYS) {
    let known = false;
    let total = 0;
    for (const item of list) {
      const v = item[key];
      if (isNum(v)) {
        known = true;
        total += v;
      }
    }
    out[key] = known ? roundTo(total, 3) : null;
  }
  return out;
}

/** True when some items declare a nutrient and others do not: the total is a lower bound. */
export function isPartialSum(list: readonly NutrientValues[], key: NutrientKey): boolean {
  let known = 0;
  for (const item of list) if (isNum(item[key])) known++;
  return known > 0 && known < list.length;
}

export const kjToKcal = (kj: number): number => kj / KJ_PER_KCAL;
export const kcalToKj = (kcal: number): number => kcal * KJ_PER_KCAL;
export const sodiumMgToSaltG = (sodiumMg: number): number => (sodiumMg / 1000) * SALT_PER_SODIUM;
export const saltGToSodiumMg = (saltG: number): number => (saltG / SALT_PER_SODIUM) * 1000;

/** Energy from macros with EU Atwater factors. Returns null if no macro is known. */
export function atwaterKcal(values: NutrientValues): number | null {
  const { protein, carbs, fat, fiber } = values;
  if (!isNum(protein) && !isNum(carbs) && !isNum(fat)) return null;
  return (
    (protein ?? 0) * ENERGY_FACTORS.protein +
    (carbs ?? 0) * ENERGY_FACTORS.carbs +
    (fat ?? 0) * ENERGY_FACTORS.fat +
    (fiber ?? 0) * ENERGY_FACTORS.fiber
  );
}

/**
 * Fills derivable gaps (kcal from kJ and vice versa, salt from sodium and vice versa,
 * energy from macros as a last resort) and marks each filled value as 'calculated'.
 * Declared values are never overwritten.
 */
export function completeNutrients(
  values: NutrientValues,
  sources: ValueSources = {},
  options: { deriveEnergyFromMacros?: boolean } = {},
): { values: NutrientValues; sources: ValueSources } {
  const v: NutrientValues = { ...values };
  const s: ValueSources = { ...sources };

  if (!isNum(v.energyKcal) && isNum(v.energyKj)) {
    v.energyKcal = roundTo(kjToKcal(v.energyKj), 1);
    s.energyKcal = 'calculated';
  }
  if (!isNum(v.energyKj) && isNum(v.energyKcal)) {
    v.energyKj = roundTo(kcalToKj(v.energyKcal), 0);
    s.energyKj = 'calculated';
  }
  if (!isNum(v.salt) && isNum(v.sodium)) {
    v.salt = roundTo(sodiumMgToSaltG(v.sodium), 2);
    s.salt = 'calculated';
  }
  if (!isNum(v.sodium) && isNum(v.salt)) {
    v.sodium = roundTo(saltGToSodiumMg(v.salt), 0);
    s.sodium = 'calculated';
  }
  if (options.deriveEnergyFromMacros && !isNum(v.energyKcal)) {
    const kcal = atwaterKcal(v);
    if (kcal != null) {
      v.energyKcal = roundTo(kcal, 0);
      v.energyKj = roundTo(kcalToKj(kcal), 0);
      s.energyKcal = 'calculated';
      s.energyKj = 'calculated';
    }
  }
  return { values: v, sources: s };
}

/** Share of energy that comes from each macro (0..1). Uses Atwater, so it sums to 1. */
export function macroEnergySplit(values: NutrientValues): { protein: number; carbs: number; fat: number } {
  const p = (values.protein ?? 0) * ENERGY_FACTORS.protein;
  const c = (values.carbs ?? 0) * ENERGY_FACTORS.carbs;
  const f = (values.fat ?? 0) * ENERGY_FACTORS.fat;
  const total = p + c + f;
  if (total <= 0) return { protein: 0, carbs: 0, fat: 0 };
  return { protein: p / total, carbs: c / total, fat: f / total };
}

/** Macro energy in kcal, for drawing the layers of the day jar. */
export function macroEnergyKcal(values: NutrientValues): { protein: number; carbs: number; fat: number } {
  return {
    protein: (values.protein ?? 0) * ENERGY_FACTORS.protein,
    carbs: (values.carbs ?? 0) * ENERGY_FACTORS.carbs,
    fat: (values.fat ?? 0) * ENERGY_FACTORS.fat,
  };
}

export interface GoalProgress {
  consumed: number;
  target: number;
  remaining: number;
  over: number;
  /** consumed / target, 0..n (not clamped). 0 when there is no target. */
  ratio: number;
  percent: number;
}

export function goalProgress(consumed: number | null | undefined, target: number | null | undefined): GoalProgress {
  const c = isNum(consumed) ? Math.max(0, consumed) : 0;
  const t = isNum(target) ? Math.max(0, target) : 0;
  const ratio = t > 0 ? c / t : 0;
  return {
    consumed: c,
    target: t,
    remaining: Math.max(0, t - c),
    over: Math.max(0, c - t),
    ratio,
    percent: Math.round(ratio * 100),
  };
}

/**
 * Nutrient density: grams of protein and fibre per 100 kcal. Informative only.
 * Returns null when energy is unknown or zero.
 */
export function nutrientDensity(values: NutrientValues): { proteinPer100Kcal: number; fiberPer100Kcal: number } | null {
  const kcal = values.energyKcal;
  if (!isNum(kcal) || kcal <= 0) return null;
  return {
    proteinPer100Kcal: roundTo(((values.protein ?? 0) / kcal) * 100, 1),
    fiberPer100Kcal: roundTo(((values.fiber ?? 0) / kcal) * 100, 1),
  };
}

export const hasAnyNutrient = (values: NutrientValues): boolean => NUTRIENT_KEYS.some((k) => isNum(values[k]));
