import type { FoodInput } from '@/database/repositories';

/** A food found online, not yet saved locally. */
export interface ExternalFoodCandidate {
  key: string;
  source: 'openfoodfacts' | 'usda';
  sourceRef: string;
  name: string;
  brand: string | null;
  imageUrl: string | null;
  energyKcal: number | null;
  protein: number | null;
  carbs: number | null;
  fat: number | null;
  basis: '100g' | '100ml';
  /** Complete input, ready for foods.upsertExternal once the user picks it. */
  input: FoodInput & { sourceRef: string };
}
