import { GENERIC_FOODS } from '@/database/seed/generic-foods';
import type { TextFood } from '../types';

/** The local database as the matcher sees it, straight from the seed (no SQLite needed). */
export function genericTextFoods(): TextFood[] {
  return GENERIC_FOODS.map(([name, nameEn, category, kcal, , , , , , , , extras = {}]) => ({
    id: `generic:${name}`,
    name,
    brand: null,
    altName: nameEn,
    source: 'generic',
    category,
    basis: extras.ml ? '100ml' : '100g',
    servingSize: extras.serving ?? null,
    servingLabel: extras.servingLabel ?? null,
    pieceWeight: extras.piece ?? null,
    packageSize: null,
    density: extras.density ?? null,
    kcal100: kcal,
    useCount: 0,
    lastBaseAmount: null,
  }));
}
