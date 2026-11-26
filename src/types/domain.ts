/**
 * Domain vocabulary shared by services, repositories and UI.
 * Units: energy kcal / kJ, macros and salt in grams, sodium and cholesterol in milligrams.
 */

export const NUTRIENT_KEYS = [
  'energyKcal',
  'energyKj',
  'protein',
  'carbs',
  'sugars',
  'fat',
  'saturatedFat',
  'fiber',
  'salt',
  'sodium',
  'cholesterol',
] as const;

export type NutrientKey = (typeof NUTRIENT_KEYS)[number];

/** null / undefined = not declared. 0 = declared as zero. */
export type NutrientValues = Partial<Record<NutrientKey, number | null>>;

/** Where a number came from. Shown to the user as a provenance mark. */
export type ValueSource =
  | 'label' // read from a label by OCR + structured parsing
  | 'label_ai' // read from a label by the AI model (no OCR)
  | 'database' // taken from a food database (local, Open Food Facts, USDA)
  | 'calculated' // derived by the app (kJ->kcal, sodium->salt, recipe totals, Atwater)
  | 'estimated' // estimated by the AI from a photo
  | 'manual'; // typed by the user

export type ValueSources = Partial<Record<NutrientKey, ValueSource>>;

/** Entry-level origin, including entries that are not tied to a food. */
export type EntrySource = ValueSource | 'quick_add';

export type NutritionBasis = '100g' | '100ml';

export const MEAL_TYPES = [
  'breakfast',
  'morning_snack',
  'lunch',
  'afternoon_snack',
  'dinner',
  'evening_snack',
  'other',
] as const;
export type MealType = (typeof MEAL_TYPES)[number];

export const FOOD_CATEGORIES = [
  'meat',
  'fish',
  'fruit',
  'vegetables',
  'cereals',
  'pasta',
  'bread',
  'dairy',
  'cheese',
  'sweets',
  'snacks',
  'beverages',
  'legumes',
  'condiments',
  'fast_food',
  'ready_meals',
  'other',
] as const;
export type FoodCategory = (typeof FOOD_CATEGORIES)[number];

export type FoodSource = 'generic' | 'openfoodfacts' | 'usda' | 'label' | 'ai' | 'user' | 'recipe';

export const PORTION_UNITS = ['g', 'ml', 'serving', 'piece', 'package', 'tbsp', 'tsp', 'cup', 'kg', 'l', 'oz'] as const;
export type PortionUnit = (typeof PORTION_UNITS)[number];

/** Everything needed to turn a quantity in any unit into the basis quantity of a food. */
export interface PortionContext {
  basis: NutritionBasis;
  /** One serving, expressed in the basis unit (g or ml). */
  servingAmount?: number | null;
  servingLabel?: string | null;
  /** One piece in grams. */
  pieceGrams?: number | null;
  /** Whole package in the basis unit. */
  packageAmount?: number | null;
  /** g per ml. Unknown => 1 (flagged as approximate by the converter). */
  density?: number | null;
}

export interface Food {
  id: string;
  name: string;
  altName: string | null;
  brand: string | null;
  category: FoodCategory;
  description: string | null;
  referenceAmount: number;
  referenceUnit: 'g' | 'ml';
  servingSize: number | null;
  servingUnit: string | null;
  servingLabel: string | null;
  packageSize: number | null;
  pieceWeight: number | null;
  density: number | null;
  ingredientsText: string | null;
  allergens: string[];
  additives: string[];
  imageUri: string | null;
  source: FoodSource;
  sourceRef: string | null;
  isVerified: boolean;
  isEstimated: boolean;
  isUserCreated: boolean;
  recipeId: string | null;
  createdAt: number;
  updatedAt: number;
  basis: NutritionBasis;
  nutrients: NutrientValues;
  valueSources: ValueSources;
  barcodes: string[];
  isFavorite: boolean;
}

export interface MealEntry {
  id: string;
  mealId: string;
  mealType: MealType;
  date: string;
  foodId: string | null;
  recipeId: string | null;
  name: string;
  brand: string | null;
  amount: number;
  unit: PortionUnit;
  baseQuantity: number;
  basis: NutritionBasis;
  per100: NutrientValues;
  portionContext: PortionContext;
  nutrients: NutrientValues;
  dataSource: EntrySource;
  valueSources: ValueSources;
  isEstimated: boolean;
  confidence: number | null;
  photoUri: string | null;
  time: string | null;
  notes: string | null;
  position: number;
  createdAt: number;
  updatedAt: number;
}

export interface Meal {
  id: string;
  date: string;
  type: MealType;
  time: string | null;
  notes: string | null;
  photoUri: string | null;
  rating: number | null;
  hungerBefore: number | null;
  fullnessAfter: number | null;
}

export interface MealWithEntries {
  type: MealType;
  meal: Meal | null;
  entries: MealEntry[];
  totals: NutrientValues;
}

export interface NutritionGoals {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  waterMl: number;
  effectiveFrom: string;
}

/** Whether a calorie goal is the app's estimate from the data in Obiettivi or a figure the user typed. */
export type CalorieGoalSource = 'suggested' | 'manual';

/** The part of a goal row the energy balance needs. `calorieSource` is null on rows saved before it was recorded. */
export interface GoalMaintenance {
  effectiveFrom: string;
  calories: number;
  calorieSource: CalorieGoalSource | null;
  maintenanceKcal: number | null;
}

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active';
export type GoalIntent = 'maintain' | 'gentle_loss' | 'gentle_gain';

/** Optional data used only to *suggest* goals. Never applied automatically. */
export interface GoalProfile {
  sex?: 'female' | 'male' | null;
  ageYears?: number | null;
  heightCm?: number | null;
  weightKg?: number | null;
  activity?: ActivityLevel | null;
  intent?: GoalIntent | null;
}

export interface NotificationPreferences {
  mealReminders: { enabled: boolean; times: Partial<Record<MealType, string>> };
  water: { enabled: boolean; everyMinutes: number; from: string; to: string };
  weight: { enabled: boolean; weekday: number; time: string };
  dailySummary: { enabled: boolean; time: string };
}

export type ThemePreference = 'dark' | 'light' | 'system';
export type LanguagePreference = 'system' | 'it' | 'en';
export type WeightUnit = 'kg' | 'lb';
export type EnergyUnit = 'kcal' | 'kj';
export type AIProviderId = 'gemini' | 'anthropic' | 'openai';
export type OcrProviderId = 'mlkit' | 'google-vision' | 'ai';

export interface UserSettings {
  name: string;
  avatarUri: string | null;
  language: LanguagePreference;
  theme: ThemePreference;
  weightUnit: WeightUnit;
  energyUnit: EnergyUnit;
  aiProvider: AIProviderId | null;
  aiModel: string | null;
  ocrProvider: OcrProviderId | null;
  saveFoodPhotos: boolean;
  notifications: NotificationPreferences;
  goalProfile: GoalProfile;
  onboarded: boolean;
}

export interface DailySummary {
  date: string;
  energyKcal: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  sugars: number;
  saturatedFat: number;
  salt: number;
  waterMl: number;
  entryCount: number;
}

export interface WeightEntry {
  id: string;
  date: string;
  time: string | null;
  weightKg: number;
  notes: string | null;
}

export interface WaterEntry {
  id: string;
  date: string;
  time: string | null;
  amountMl: number;
  createdAt: number;
}
