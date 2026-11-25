import type { NutrientKey, NutrientValues } from '@/types/domain';
import { atwaterKcal, KJ_PER_KCAL, saltGToSodiumMg } from './calc';

/**
 * Plausibility checks for values expressed per 100 g / 100 ml.
 * Nothing here corrects a value: the checks only explain what looks wrong so the
 * confirmation screen can ask the user.
 */

export type IssueSeverity = 'error' | 'warning';

export type IssueCode =
  | 'negative'
  | 'exceeds_100g'
  | 'energy_too_high'
  | 'sugars_exceed_carbs'
  | 'saturates_exceed_fat'
  | 'macros_exceed_100g'
  | 'energy_macro_mismatch'
  | 'kj_kcal_mismatch'
  | 'salt_sodium_mismatch'
  | 'sodium_too_high'
  | 'cholesterol_too_high'
  | 'missing_energy';

export interface ValidationIssue {
  code: IssueCode;
  severity: IssueSeverity;
  fields: NutrientKey[];
  /** Numbers that make the message concrete (e.g. expected vs declared kcal). */
  detail?: Record<string, number>;
}

const isNum = (v: number | null | undefined): v is number => typeof v === 'number' && Number.isFinite(v);

const MASS_FIELDS: NutrientKey[] = ['protein', 'carbs', 'sugars', 'fat', 'saturatedFat', 'fiber', 'salt'];

export function validatePer100(values: NutrientValues): ValidationIssue[] {
  const issues: ValidationIssue[] = [];

  for (const key of Object.keys(values) as NutrientKey[]) {
    const v = values[key];
    if (isNum(v) && v < 0) issues.push({ code: 'negative', severity: 'error', fields: [key] });
  }

  // A single component cannot weigh more than the 100 g it is part of.
  for (const key of MASS_FIELDS) {
    const v = values[key];
    if (isNum(v) && v > 100.5) issues.push({ code: 'exceeds_100g', severity: 'error', fields: [key], detail: { value: v } });
  }

  const { energyKcal, energyKj, protein, carbs, sugars, fat, saturatedFat, fiber, salt, sodium, cholesterol } = values;

  // Pure fat is ~900 kcal / 100 g; nothing edible goes meaningfully above it.
  if (isNum(energyKcal) && energyKcal > 905) {
    issues.push({ code: 'energy_too_high', severity: 'error', fields: ['energyKcal'], detail: { value: energyKcal } });
  }
  if (isNum(sugars) && isNum(carbs) && sugars > carbs + 0.5) {
    issues.push({ code: 'sugars_exceed_carbs', severity: 'error', fields: ['sugars', 'carbs'] });
  }
  if (isNum(saturatedFat) && isNum(fat) && saturatedFat > fat + 0.5) {
    issues.push({ code: 'saturates_exceed_fat', severity: 'error', fields: ['saturatedFat', 'fat'] });
  }

  const macroMass = (protein ?? 0) + (carbs ?? 0) + (fat ?? 0) + (fiber ?? 0) + (salt ?? 0);
  if (macroMass > 103) {
    issues.push({
      code: 'macros_exceed_100g',
      severity: 'error',
      fields: ['protein', 'carbs', 'fat'],
      detail: { total: Math.round(macroMass * 10) / 10 },
    });
  }

  if (isNum(energyKcal) && isNum(energyKj) && energyKcal > 0) {
    const expectedKj = energyKcal * KJ_PER_KCAL;
    if (Math.abs(energyKj - expectedKj) / expectedKj > 0.06 && Math.abs(energyKj - expectedKj) > 8) {
      issues.push({
        code: 'kj_kcal_mismatch',
        severity: 'warning',
        fields: ['energyKj', 'energyKcal'],
        detail: { expectedKj: Math.round(expectedKj) },
      });
    }
  }

  const expected = atwaterKcal(values);
  if (isNum(energyKcal) && expected != null && isNum(protein) && isNum(carbs) && isNum(fat)) {
    // Polyols, alcohol and rounding on labels allow some slack.
    const diff = Math.abs(energyKcal - expected);
    if (diff > Math.max(25, expected * 0.2)) {
      issues.push({
        code: 'energy_macro_mismatch',
        severity: 'warning',
        fields: ['energyKcal'],
        detail: { expectedKcal: Math.round(expected), declaredKcal: Math.round(energyKcal) },
      });
    }
  }

  if (isNum(salt) && isNum(sodium) && salt > 0.05) {
    const expectedSodium = saltGToSodiumMg(salt);
    if (Math.abs(sodium - expectedSodium) / expectedSodium > 0.15 && Math.abs(sodium - expectedSodium) > 20) {
      issues.push({
        code: 'salt_sodium_mismatch',
        severity: 'warning',
        fields: ['salt', 'sodium'],
        detail: { expectedSodiumMg: Math.round(expectedSodium) },
      });
    }
  }
  // 100 g of pure salt hold ~39 300 mg sodium.
  if (isNum(sodium) && sodium > 40000) {
    issues.push({ code: 'sodium_too_high', severity: 'error', fields: ['sodium'], detail: { value: sodium } });
  }
  // Egg yolk ~1 100 mg / 100 g; brains ~3 000 mg are the extreme of real foods.
  if (isNum(cholesterol) && cholesterol > 3500) {
    issues.push({ code: 'cholesterol_too_high', severity: 'error', fields: ['cholesterol'], detail: { value: cholesterol } });
  }

  if (!isNum(energyKcal) && !isNum(energyKj)) {
    issues.push({ code: 'missing_energy', severity: 'warning', fields: ['energyKcal'] });
  }
  return issues;
}

export const fieldsWithIssues = (issues: ValidationIssue[]): Set<NutrientKey> =>
  new Set(issues.flatMap((i) => i.fields));

export const hasBlockingIssue = (issues: ValidationIssue[]): boolean => issues.some((i) => i.severity === 'error');
