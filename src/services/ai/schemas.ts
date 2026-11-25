import { z } from 'zod';

/**
 * Output contracts of each AI task. Keys are snake_case as in the product brief; the
 * app maps them to domain types after validation. Numbers are coerced and clamped so a
 * stray string ("120") does not fail the whole response.
 */

const num = z.coerce.number().finite();
const nullableNum = z.union([num, z.null()]).optional().transform((v) => (v == null ? null : v));
const nullableStr = z.union([z.string(), z.null()]).optional().transform((v) => (v == null || v.trim() === '' ? null : v.trim()));
const confidence = z.coerce.number().min(0).max(1).catch(0.5);

export const nutritionPer100Schema = z.object({
  calories: nullableNum,
  protein: nullableNum,
  carbohydrates: nullableNum,
  sugars: nullableNum,
  fat: nullableNum,
  saturated_fat: nullableNum,
  fiber: nullableNum,
  salt: nullableNum,
});
export type AINutritionPer100 = z.infer<typeof nutritionPer100Schema>;

export const recognizedItemSchema = z.object({
  name: z.string().min(1),
  variant: nullableStr,
  estimated_weight_g: num.min(0).max(5000),
  confidence,
  cooking_method: nullableStr,
  is_condiment: z.boolean().catch(false),
  nutrition_per_100g: nutritionPer100Schema,
});

export const foodRecognitionSchema = z.object({
  kind: z.enum(['dish', 'single_food', 'package', 'not_food']).catch('dish'),
  food_name: z.string().min(1),
  description: nullableStr,
  estimated_weight_g: nullableNum,
  confidence,
  is_estimated: z.literal(true).catch(true),
  cooking_method: nullableStr,
  items: z.array(recognizedItemSchema).max(20),
  notes: nullableStr,
});
export type FoodRecognition = z.infer<typeof foodRecognitionSchema>;

const quantitySchema = z
  .object({ amount: num.min(0), unit: z.enum(['g', 'ml']).catch('g'), label: nullableStr })
  .nullable()
  .optional()
  .transform((v) => v ?? null);

export const packageAnalysisSchema = z.object({
  legible: z.boolean().catch(true),
  product_name: z.string().min(1),
  brand: nullableStr,
  variant: nullableStr,
  category: nullableStr,
  package_size: quantitySchema,
  serving_size: quantitySchema,
  ingredients_text: nullableStr,
  allergens: z.array(z.string()).catch([]),
  may_contain: z.array(z.string()).catch([]),
  nutrition_basis: z.enum(['per_100g', 'per_100ml', 'per_serving', 'none']).catch('none'),
  nutrition: nutritionPer100Schema.nullable().optional().transform((v) => v ?? null),
  barcode: nullableStr,
  confidence,
});
export type PackageAnalysis = z.infer<typeof packageAnalysisSchema>;

export const LABEL_NUTRIENTS = [
  'energy_kj',
  'energy_kcal',
  'fat',
  'saturated_fat',
  'carbohydrates',
  'sugars',
  'fiber',
  'protein',
  'salt',
  'sodium_mg',
  'cholesterol_mg',
] as const;

export const labelTranscriptionSchema = z.object({
  legible: z.boolean().catch(true),
  columns: z
    .array(
      z.object({
        basis: z.enum(['per_100g', 'per_100ml', 'per_serving', 'per_package']).catch('per_100g'),
        quantity: nullableNum,
        unit: z.union([z.enum(['g', 'ml']), z.null()]).optional().catch(null),
        header: nullableStr,
      }),
    )
    .min(1)
    .max(4),
  rows: z
    .array(
      z.object({
        nutrient: z.enum(LABEL_NUTRIENTS),
        values: z.array(z.union([num, z.null()])).max(4),
        less_than: z.boolean().catch(false),
      }),
    )
    .max(20),
  serving_size: quantitySchema,
  confidence,
});
export type LabelTranscription = z.infer<typeof labelTranscriptionSchema>;

export const mealAnalysisSchema = z.object({
  summary: z.string().min(1),
  observations: z.array(z.string()).max(5),
});
export type MealAnalysis = z.infer<typeof mealAnalysisSchema>;

export const ingredientAnalysisSchema = z.object({
  main_ingredients: z.array(z.string()).max(8),
  declared_allergens: z.array(z.string()).max(14),
  may_contain: z.array(z.string()).max(14),
  additives: z.array(z.object({ code: nullableStr, name: z.string() })).max(30),
  notes: z.array(z.string()).max(4),
});
export type IngredientAnalysisAI = z.infer<typeof ingredientAnalysisSchema>;

// ------------------------------------------------------------------ JSON Schemas for providers
// Written by hand (not generated) so they stay inside the JSON Schema subset that
// Gemini, Claude tool input and OpenAI json_schema all accept.

type JSONSchema = Record<string, unknown>;
const NUM_OR_NULL: JSONSchema = { type: ['number', 'null'] };
const STR_OR_NULL: JSONSchema = { type: ['string', 'null'] };
const CONF: JSONSchema = { type: 'number', minimum: 0, maximum: 1 };
const obj = (properties: Record<string, JSONSchema>, required = Object.keys(properties)): JSONSchema => ({
  type: 'object',
  properties,
  required,
});

const NUTRITION_JSON = obj({
  calories: NUM_OR_NULL,
  protein: NUM_OR_NULL,
  carbohydrates: NUM_OR_NULL,
  sugars: NUM_OR_NULL,
  fat: NUM_OR_NULL,
  saturated_fat: NUM_OR_NULL,
  fiber: NUM_OR_NULL,
  salt: NUM_OR_NULL,
});

const QUANTITY_JSON: JSONSchema = {
  type: ['object', 'null'],
  properties: { amount: { type: 'number' }, unit: { type: 'string', enum: ['g', 'ml'] }, label: STR_OR_NULL },
  required: ['amount', 'unit', 'label'],
};

export const FOOD_RECOGNITION_JSON = obj({
  kind: { type: 'string', enum: ['dish', 'single_food', 'package', 'not_food'] },
  food_name: { type: 'string' },
  description: STR_OR_NULL,
  estimated_weight_g: NUM_OR_NULL,
  confidence: CONF,
  is_estimated: { type: 'boolean' },
  cooking_method: STR_OR_NULL,
  items: {
    type: 'array',
    maxItems: 20,
    items: obj({
      name: { type: 'string' },
      variant: STR_OR_NULL,
      estimated_weight_g: { type: 'number' },
      confidence: CONF,
      cooking_method: STR_OR_NULL,
      is_condiment: { type: 'boolean' },
      nutrition_per_100g: NUTRITION_JSON,
    }),
  },
  notes: STR_OR_NULL,
});

export const PACKAGE_ANALYSIS_JSON = obj({
  legible: { type: 'boolean' },
  product_name: { type: 'string' },
  brand: STR_OR_NULL,
  variant: STR_OR_NULL,
  category: STR_OR_NULL,
  package_size: QUANTITY_JSON,
  serving_size: QUANTITY_JSON,
  ingredients_text: STR_OR_NULL,
  allergens: { type: 'array', items: { type: 'string' } },
  may_contain: { type: 'array', items: { type: 'string' } },
  nutrition_basis: { type: 'string', enum: ['per_100g', 'per_100ml', 'per_serving', 'none'] },
  nutrition: { ...NUTRITION_JSON, type: ['object', 'null'] },
  barcode: STR_OR_NULL,
  confidence: CONF,
});

export const LABEL_TRANSCRIPTION_JSON = obj({
  legible: { type: 'boolean' },
  columns: {
    type: 'array',
    minItems: 1,
    maxItems: 4,
    items: obj({
      basis: { type: 'string', enum: ['per_100g', 'per_100ml', 'per_serving', 'per_package'] },
      quantity: NUM_OR_NULL,
      unit: STR_OR_NULL,
      header: STR_OR_NULL,
    }),
  },
  rows: {
    type: 'array',
    items: obj({
      nutrient: { type: 'string', enum: [...LABEL_NUTRIENTS] },
      values: { type: 'array', items: NUM_OR_NULL },
      less_than: { type: 'boolean' },
    }),
  },
  serving_size: QUANTITY_JSON,
  confidence: CONF,
});

export const MEAL_ANALYSIS_JSON = obj({
  summary: { type: 'string' },
  observations: { type: 'array', maxItems: 5, items: { type: 'string' } },
});

export const INGREDIENT_ANALYSIS_JSON = obj({
  main_ingredients: { type: 'array', items: { type: 'string' } },
  declared_allergens: { type: 'array', items: { type: 'string' } },
  may_contain: { type: 'array', items: { type: 'string' } },
  additives: { type: 'array', items: obj({ code: STR_OR_NULL, name: { type: 'string' } }) },
  notes: { type: 'array', items: { type: 'string' } },
});
