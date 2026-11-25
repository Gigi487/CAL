import { completeNutrients } from '@/services/nutrition/calc';
import type { ValueSources } from '@/types/domain';
import type { Repositories } from '../repositories';
import { GENERIC_FOODS, GENERIC_FOODS_VERSION } from './generic-foods';

const SEED_KEY = 'generic_foods_version';

/**
 * Installs (or refreshes) the local reference foods. Idempotent: each food is keyed by
 * source 'generic' + its Italian name, so a newer seed version updates rows in place
 * without touching user foods or diary snapshots.
 */
export function seedGenericFoods(repos: Repositories): void {
  const current = Number(repos.meta.get(SEED_KEY) ?? 0);
  if (current >= GENERIC_FOODS_VERSION) return;

  for (const [name, nameEn, category, kcal, protein, carbs, sugars, fat, saturates, fiber, salt, extras = {}] of GENERIC_FOODS) {
    const declared = {
      energyKcal: kcal,
      protein,
      carbs,
      sugars,
      fat,
      saturatedFat: saturates,
      fiber,
      salt,
      cholesterol: extras.cholesterol ?? null,
    };
    const sources: ValueSources = {};
    for (const k of Object.keys(declared) as (keyof typeof declared)[]) {
      if (declared[k] != null) sources[k] = 'database';
    }
    const { values, sources: completedSources } = completeNutrients(declared, sources);
    repos.foods.upsertExternal({
      name,
      altName: nameEn,
      category,
      basis: extras.ml ? '100ml' : '100g',
      nutrients: values,
      valueSources: completedSources,
      servingSize: extras.serving ?? null,
      servingUnit: extras.serving ? (extras.ml ? 'ml' : 'g') : null,
      servingLabel: extras.servingLabel ?? null,
      pieceWeight: extras.piece ?? null,
      density: extras.density ?? null,
      source: 'generic',
      sourceRef: `generic:${name}`,
      description: null,
      isVerified: false,
      isEstimated: false,
    });
  }
  repos.meta.set(SEED_KEY, String(GENERIC_FOODS_VERSION));
}
