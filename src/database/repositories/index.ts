import type { AppDatabase } from '../types';
import { createDiaryRepository } from './diary';
import { createFoodsRepository } from './foods';
import { createCacheRepository, createMetaRepository } from './misc';
import { createProfileRepository } from './profile';
import { createRecipesRepository, createTemplatesRepository } from './recipes';
import { createRulesRepository } from './rules';
import { createSummariesRepository, createWaterRepository, createWeightRepository } from './body';

export function createRepositories(db: AppDatabase) {
  const diary = createDiaryRepository(db);
  return {
    foods: createFoodsRepository(db),
    diary,
    profile: createProfileRepository(db),
    water: createWaterRepository(db),
    weight: createWeightRepository(db),
    summaries: createSummariesRepository(db),
    recipes: createRecipesRepository(db),
    templates: createTemplatesRepository(db, diary),
    rules: createRulesRepository(db),
    cache: createCacheRepository(db),
    meta: createMetaRepository(db),
  };
}

export type Repositories = ReturnType<typeof createRepositories>;

export type { NewEntryInput, QuickAddInput, EntryPatch, MealMetaPatch, DayView } from './diary';
export type { FoodInput, FoodSearchItem } from './foods';
export type { RecipeInput, RecipeDetail, IngredientInput, TemplateItemInput } from './recipes';
export type { FoodRule, FoodRuleGroup, RuleKind } from './rules';
