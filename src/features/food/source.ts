import type { EntrySource, Food } from '@/types/domain';

/** Provenance a diary entry inherits from the food it was logged from. */
export function entrySourceForFood(food: Food): EntrySource {
  switch (food.source) {
    case 'label':
      return 'label';
    case 'ai':
      return 'estimated';
    case 'recipe':
      return 'calculated';
    case 'user':
      return 'manual';
    default:
      return 'database';
  }
}
