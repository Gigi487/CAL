import { sql } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/**
 * Local-first schema. Every table carries millisecond timestamps; hard deletes write a
 * tombstone into `deleted_records`, so a future sync adapter can replay changes
 * (see src/services/sync). Nutrient columns are nullable on purpose: NULL means
 * "not declared / unknown", which is different from 0.
 */

const now = sql`(cast(unixepoch('subsecond') * 1000 as integer))`;

const timestamps = () => ({
  createdAt: integer('created_at').notNull().default(now),
  updatedAt: integer('updated_at').notNull().default(now),
});

const nutrientColumns = () => ({
  energyKcal: real('energy_kcal'),
  energyKj: real('energy_kj'),
  protein: real('protein'),
  carbs: real('carbs'),
  sugars: real('sugars'),
  fat: real('fat'),
  saturatedFat: real('saturated_fat'),
  fiber: real('fiber'),
  salt: real('salt'),
  sodium: real('sodium'),
  cholesterol: real('cholesterol'),
});

// ---------------------------------------------------------------- user

export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  name: text('name').notNull().default(''),
  avatarUri: text('avatar_uri'),
  ...timestamps(),
});

export const userSettings = sqliteTable('user_settings', {
  userId: text('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  language: text('language').notNull().default('system'),
  theme: text('theme').notNull().default('dark'),
  weightUnit: text('weight_unit').notNull().default('kg'),
  energyUnit: text('energy_unit').notNull().default('kcal'),
  saveFoodPhotos: integer('save_food_photos', { mode: 'boolean' }).notNull().default(true),
  /** JSON, see NotificationPreferences in src/types/domain.ts */
  notifications: text('notifications'),
  /** JSON, see GoalProfile in src/types/domain.ts (only used for suggestions) */
  goalProfile: text('goal_profile'),
  onboarded: integer('onboarded', { mode: 'boolean' }).notNull().default(false),
  ...timestamps(),
});

export const nutritionGoals = sqliteTable(
  'nutrition_goals',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    /** First day (YYYY-MM-DD) these goals apply to; history keeps older rows. */
    effectiveFrom: text('effective_from').notNull(),
    calories: real('calories').notNull(),
    protein: real('protein').notNull(),
    carbs: real('carbs').notNull(),
    fat: real('fat').notNull(),
    fiber: real('fiber').notNull(),
    waterMl: real('water_ml').notNull(),
    /**
     * Where the calorie goal came from: 'suggested' (applied from the app's estimate in
     * Obiettivi) or 'manual' (typed by the user). Null on rows saved before this was recorded.
     */
    calorieSource: text('calorie_source'),
    /** Maintenance estimate (kcal/day) behind a 'suggested' calorie goal, frozen when saved. */
    maintenanceKcal: real('maintenance_kcal'),
    ...timestamps(),
  },
  (t) => [uniqueIndex('nutrition_goals_user_from_idx').on(t.userId, t.effectiveFrom)],
);

// ---------------------------------------------------------------- foods

export const foods = sqliteTable(
  'foods',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    altName: text('alt_name'),
    brand: text('brand'),
    category: text('category').notNull().default('other'),
    description: text('description'),
    /** Reference quantity the nutrition row refers to (100). */
    referenceAmount: real('reference_amount').notNull().default(100),
    /** 'g' or 'ml' */
    referenceUnit: text('reference_unit').notNull().default('g'),
    servingSize: real('serving_size'),
    servingUnit: text('serving_unit'),
    servingLabel: text('serving_label'),
    packageSize: real('package_size'),
    /** Weight of one piece in grams (banana, egg, slice...). */
    pieceWeight: real('piece_weight'),
    /** g per ml, for converting volumes of this food. */
    density: real('density'),
    ingredientsText: text('ingredients_text'),
    /** JSON string[] */
    allergens: text('allergens'),
    /** JSON string[] of E-numbers */
    additives: text('additives'),
    imageUri: text('image_uri'),
    /** generic | openfoodfacts | label | user | recipe (usda and ai: foods saved up to 1.0.1) */
    source: text('source').notNull(),
    sourceRef: text('source_ref'),
    isVerified: integer('is_verified', { mode: 'boolean' }).notNull().default(false),
    isEstimated: integer('is_estimated', { mode: 'boolean' }).notNull().default(false),
    isUserCreated: integer('is_user_created', { mode: 'boolean' }).notNull().default(false),
    /** Lower-cased, accent-free name + brand + alt name for fast LIKE search. */
    searchText: text('search_text').notNull().default(''),
    recipeId: text('recipe_id'),
    ...timestamps(),
  },
  (t) => [
    index('foods_search_idx').on(t.searchText),
    index('foods_category_idx').on(t.category),
    uniqueIndex('foods_source_ref_idx').on(t.source, t.sourceRef),
    index('foods_recipe_idx').on(t.recipeId),
  ],
);

export const foodNutrition = sqliteTable('food_nutrition', {
  foodId: text('food_id')
    .primaryKey()
    .references(() => foods.id, { onDelete: 'cascade' }),
  /** '100g' | '100ml' */
  basis: text('basis').notNull().default('100g'),
  ...nutrientColumns(),
  /** JSON Partial<Record<NutrientKey, ValueSource>> */
  valueSources: text('value_sources'),
  updatedAt: integer('updated_at').notNull().default(now),
});

export const foodBarcodes = sqliteTable(
  'food_barcodes',
  {
    barcode: text('barcode').primaryKey(),
    foodId: text('food_id')
      .notNull()
      .references(() => foods.id, { onDelete: 'cascade' }),
    format: text('format'),
    createdAt: integer('created_at').notNull().default(now),
  },
  (t) => [index('food_barcodes_food_idx').on(t.foodId)],
);

export const foodImages = sqliteTable(
  'food_images',
  {
    id: text('id').primaryKey(),
    foodId: text('food_id').references(() => foods.id, { onDelete: 'cascade' }),
    uri: text('uri').notNull(),
    /** photo | label | package | meal */
    kind: text('kind').notNull(),
    createdAt: integer('created_at').notNull().default(now),
  },
  (t) => [index('food_images_food_idx').on(t.foodId), index('food_images_created_idx').on(t.createdAt)],
);

export const foodPortions = sqliteTable(
  'food_portions',
  {
    id: text('id').primaryKey(),
    foodId: text('food_id')
      .notNull()
      .references(() => foods.id, { onDelete: 'cascade' }),
    label: text('label').notNull(),
    /** Quantity of this portion in the food's basis unit (g or ml). */
    amount: real('amount').notNull(),
    createdAt: integer('created_at').notNull().default(now),
  },
  (t) => [index('food_portions_food_idx').on(t.foodId)],
);

export const favoriteFoods = sqliteTable('favorite_foods', {
  foodId: text('food_id')
    .primaryKey()
    .references(() => foods.id, { onDelete: 'cascade' }),
  createdAt: integer('created_at').notNull().default(now),
});

/**
 * What Cal learned from the corrections made in "Scrivi cosa hai mangiato". Every rule
 * belongs to one food, so the same vague word or unit can weigh differently for each:
 *   alias    written words -> food                  "cornetto" -> Cornetto alla crema
 *   portion  food -> usual quantity                  Pasta -> 90 g
 *   vague    vague word + food -> quantity           "un po'" + Olio extravergine -> 8 g
 *   unit     unit + food -> quantity of one unit     "bustina" + Zucchero -> 4 g
 * Quantities are in the food's basis unit (g, or ml for foods per 100 ml). The latest
 * correction replaces the previous value.
 */
export const foodRules = sqliteTable(
  'food_rules',
  {
    id: text('id').primaryKey(),
    /** alias | portion | vague | unit */
    kind: text('kind').notNull(),
    foodId: text('food_id')
      .notNull()
      .references(() => foods.id, { onDelete: 'cascade' }),
    /** alias: normalised written words; vague: canonical word; unit: canonical unit; portion: '' */
    word: text('word').notNull().default(''),
    /** The words as the user last wrote them, for the list in Profilo ("un po'", "bustine"). */
    written: text('written'),
    /** Basis quantity (g or ml); null for aliases. */
    quantity: real('quantity'),
    ...timestamps(),
  },
  (t) => [uniqueIndex('food_rules_kind_word_food_idx').on(t.kind, t.word, t.foodId), index('food_rules_food_idx').on(t.foodId)],
);

/** RecentFood + frequency: one row per food, updated every time it is logged. */
export const foodUsage = sqliteTable(
  'food_usage',
  {
    foodId: text('food_id')
      .primaryKey()
      .references(() => foods.id, { onDelete: 'cascade' }),
    useCount: integer('use_count').notNull().default(0),
    lastUsedAt: integer('last_used_at').notNull(),
    lastAmount: real('last_amount'),
    lastUnit: text('last_unit'),
    lastMealType: text('last_meal_type'),
  },
  (t) => [index('food_usage_last_idx').on(t.lastUsedAt), index('food_usage_count_idx').on(t.useCount)],
);

// ---------------------------------------------------------------- diary

export const meals = sqliteTable(
  'meals',
  {
    id: text('id').primaryKey(),
    /** YYYY-MM-DD, local calendar day */
    date: text('date').notNull(),
    /** breakfast | morning_snack | lunch | afternoon_snack | dinner | evening_snack | other */
    type: text('type').notNull(),
    /** HH:mm */
    time: text('time'),
    notes: text('notes'),
    photoUri: text('photo_uri'),
    rating: integer('rating'),
    hungerBefore: integer('hunger_before'),
    fullnessAfter: integer('fullness_after'),
    ...timestamps(),
  },
  (t) => [uniqueIndex('meals_date_type_idx').on(t.date, t.type), index('meals_date_idx').on(t.date)],
);

export const mealEntries = sqliteTable(
  'meal_entries',
  {
    id: text('id').primaryKey(),
    mealId: text('meal_id')
      .notNull()
      .references(() => meals.id, { onDelete: 'cascade' }),
    foodId: text('food_id').references(() => foods.id, { onDelete: 'set null' }),
    recipeId: text('recipe_id'),
    name: text('name').notNull(),
    brand: text('brand'),
    amount: real('amount').notNull(),
    unit: text('unit').notNull(),
    /** Quantity in the basis unit of per100 (grams for '100g', millilitres for '100ml'). */
    baseQuantity: real('base_quantity').notNull(),
    /** Snapshot of the per-100 values used at logging time (JSON NutrientValues). */
    per100: text('per100').notNull(),
    basis: text('basis').notNull().default('100g'),
    /** Unit conversion helpers captured with the snapshot (JSON PortionContext). */
    portionContext: text('portion_context'),
    /** Consumed values, already scaled: summed directly for totals. */
    ...nutrientColumns(),
    /** label | label_ai | database | calculated | estimated | manual | quick_add */
    dataSource: text('data_source').notNull(),
    /** JSON Partial<Record<NutrientKey, ValueSource>> */
    valueSources: text('value_sources'),
    isEstimated: integer('is_estimated', { mode: 'boolean' }).notNull().default(false),
    confidence: real('confidence'),
    photoUri: text('photo_uri'),
    time: text('time'),
    notes: text('notes'),
    position: integer('position').notNull().default(0),
    ...timestamps(),
  },
  (t) => [
    index('meal_entries_meal_idx').on(t.mealId),
    index('meal_entries_food_idx').on(t.foodId),
    index('meal_entries_created_idx').on(t.createdAt),
  ],
);

// ---------------------------------------------------------------- recipes & templates

export const recipes = sqliteTable('recipes', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  servings: real('servings').notNull().default(1),
  finalWeightG: real('final_weight_g'),
  instructions: text('instructions'),
  photoUri: text('photo_uri'),
  notes: text('notes'),
  /** The generated food row that makes the recipe loggable and searchable. */
  foodId: text('food_id').references(() => foods.id, { onDelete: 'set null' }),
  ...timestamps(),
});

export const recipeIngredients = sqliteTable(
  'recipe_ingredients',
  {
    id: text('id').primaryKey(),
    recipeId: text('recipe_id')
      .notNull()
      .references(() => recipes.id, { onDelete: 'cascade' }),
    foodId: text('food_id').references(() => foods.id, { onDelete: 'set null' }),
    name: text('name').notNull(),
    amount: real('amount').notNull(),
    unit: text('unit').notNull(),
    /** Quantity in the basis unit of per100 (grams for '100g', millilitres for '100ml'). */
    baseQuantity: real('base_quantity').notNull(),
    per100: text('per100').notNull(),
    basis: text('basis').notNull().default('100g'),
    portionContext: text('portion_context'),
    position: integer('position').notNull().default(0),
  },
  (t) => [index('recipe_ingredients_recipe_idx').on(t.recipeId)],
);

export const mealTemplates = sqliteTable('meal_templates', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  mealType: text('meal_type'),
  useCount: integer('use_count').notNull().default(0),
  lastUsedAt: integer('last_used_at'),
  ...timestamps(),
});

export const mealTemplateItems = sqliteTable(
  'meal_template_items',
  {
    id: text('id').primaryKey(),
    templateId: text('template_id')
      .notNull()
      .references(() => mealTemplates.id, { onDelete: 'cascade' }),
    foodId: text('food_id').references(() => foods.id, { onDelete: 'set null' }),
    recipeId: text('recipe_id'),
    name: text('name').notNull(),
    brand: text('brand'),
    amount: real('amount').notNull(),
    unit: text('unit').notNull(),
    /** Quantity in the basis unit of per100 (grams for '100g', millilitres for '100ml'). */
    baseQuantity: real('base_quantity').notNull(),
    per100: text('per100').notNull(),
    basis: text('basis').notNull().default('100g'),
    portionContext: text('portion_context'),
    dataSource: text('data_source').notNull(),
    valueSources: text('value_sources'),
    isEstimated: integer('is_estimated', { mode: 'boolean' }).notNull().default(false),
    /** kcal of this item at its quantity, for the template list. */
    energyKcalCache: real('energy_kcal_cache'),
    position: integer('position').notNull().default(0),
  },
  (t) => [index('meal_template_items_template_idx').on(t.templateId)],
);

// ---------------------------------------------------------------- body & water

export const weightEntries = sqliteTable(
  'weight_entries',
  {
    id: text('id').primaryKey(),
    date: text('date').notNull(),
    time: text('time'),
    /** Always stored in kg; converted at the edges. */
    weightKg: real('weight_kg').notNull(),
    notes: text('notes'),
    ...timestamps(),
  },
  (t) => [index('weight_entries_date_idx').on(t.date)],
);

export const waterEntries = sqliteTable(
  'water_entries',
  {
    id: text('id').primaryKey(),
    date: text('date').notNull(),
    time: text('time'),
    amountMl: real('amount_ml').notNull(),
    ...timestamps(),
  },
  (t) => [index('water_entries_date_idx').on(t.date)],
);

/** Materialised per-day totals, refreshed by the repositories after every write. */
export const dailySummaries = sqliteTable('daily_summaries', {
  date: text('date').primaryKey(),
  energyKcal: real('energy_kcal').notNull().default(0),
  protein: real('protein').notNull().default(0),
  carbs: real('carbs').notNull().default(0),
  fat: real('fat').notNull().default(0),
  fiber: real('fiber').notNull().default(0),
  sugars: real('sugars').notNull().default(0),
  saturatedFat: real('saturated_fat').notNull().default(0),
  salt: real('salt').notNull().default(0),
  waterMl: real('water_ml').notNull().default(0),
  entryCount: integer('entry_count').notNull().default(0),
  updatedAt: integer('updated_at').notNull().default(now),
});

// ---------------------------------------------------------------- infrastructure

export const externalCache = sqliteTable(
  'external_cache',
  {
    key: text('key').primaryKey(),
    source: text('source').notNull(),
    payload: text('payload').notNull(),
    fetchedAt: integer('fetched_at').notNull(),
    expiresAt: integer('expires_at').notNull(),
  },
  (t) => [index('external_cache_expires_idx').on(t.expiresAt)],
);


export const deletedRecords = sqliteTable(
  'deleted_records',
  {
    id: text('id').primaryKey(),
    tableName: text('table_name').notNull(),
    recordId: text('record_id').notNull(),
    deletedAt: integer('deleted_at').notNull().default(now),
  },
  (t) => [index('deleted_records_deleted_idx').on(t.deletedAt)],
);

export const syncMeta = sqliteTable('sync_meta', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
