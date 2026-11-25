import { runStructured } from './client';
import {
  FOOD_RECOGNITION_JSON,
  INGREDIENT_ANALYSIS_JSON,
  LABEL_TRANSCRIPTION_JSON,
  MEAL_ANALYSIS_JSON,
  PACKAGE_ANALYSIS_JSON,
  foodRecognitionSchema,
  ingredientAnalysisSchema,
  labelTranscriptionSchema,
  mealAnalysisSchema,
  packageAnalysisSchema,
} from './schemas';
import type { AIPart } from './types';

/**
 * One function per AI job, each with its own prompt and output contract
 * (brief §31: recognition, label OCR, parsing, portions, ingredients, meal analysis,
 * assistant are separate calls). Prompts are in English for model reliability; the
 * output language follows the app language.
 */

type Lang = 'it' | 'en';
const languageName = (lang: Lang) => (lang === 'it' ? 'Italian' : 'English');

const HONESTY = `Honesty rules:
- You cannot weigh food from a photo. Every weight and nutrient you give is an ESTIMATE; set confidence honestly (0.3-0.6 for typical photos, above 0.8 only when the portion is unambiguous, e.g. a whole fruit or a single packaged item).
- Never invent precise-looking numbers you cannot see. Use typical reference values per 100 g for nutrients.
- If something is not visible or not identifiable, say so via low confidence or null.
- Do not give medical, diet or health judgements.`;

const image = (base64: string, mimeType: string): AIPart => ({ type: 'image', base64, mimeType });

// ------------------------------------------------------------------ Food Recognition + Portion Estimation

export async function recognizeFood(
  input: { base64: string; mimeType: string; mode: 'dish' | 'single'; lang: Lang; hint?: string | null },
  signal?: AbortSignal,
) {
  const system = `You identify foods in photos for a nutrition diary app. ${HONESTY}
Write food names and descriptions in ${languageName(input.lang)}, using common supermarket/cookbook names (e.g. "Pasta di semola cotta", "Petto di pollo ai ferri", "Olio extravergine d'oliva").`;
  const task =
    input.mode === 'dish'
      ? `Analyse this plate/meal. Identify each visible food and the likely hidden ingredients (cooking oil, butter, dressings, sauces) as separate items; mark those with is_condiment=true and give them low confidence when they are assumed rather than seen.
For every item estimate the edible weight in grams as eaten (cooked weight for cooked foods), the cooking method when recognisable, and typical nutrition per 100 g of that item as eaten.
food_name is a short name for the whole dish; estimated_weight_g is the total plate weight.`
      : `Identify the single food in the photo (with its variant, e.g. "Mela Golden", "Banana", "Cornetto alla crema"). Estimate its edible weight in grams. Return it as the only element of items, with typical nutrition per 100 g.`;
  const result = await runStructured(
    'food_recognition',
    {
      system,
      messages: [
        {
          role: 'user',
          parts: [
            image(input.base64, input.mimeType),
            { type: 'text', text: `${task}${input.hint ? `\nUser hint: ${input.hint}` : ''}\nIf the photo shows no food, set kind="not_food" and items=[].` },
          ],
        },
      ],
      schema: FOOD_RECOGNITION_JSON,
      schemaName: 'food_recognition',
      temperature: 0.2,
      signal,
    },
    foodRecognitionSchema,
  );
  return result;
}

// ------------------------------------------------------------------ Package analysis

export async function analyzePackage(input: { base64: string; mimeType: string; lang: Lang }, signal?: AbortSignal) {
  const system = `You read food packaging for a nutrition diary app. Report only what is printed and legible on the package; use null for anything you cannot read. Do not guess nutrition values: fill "nutrition" only with numbers actually printed in the nutrition table, and set nutrition_basis to the column they come from (prefer the per 100 g / 100 ml column).
Allergens: list those emphasised in the ingredients (bold/CAPITALS) or declared; may_contain lists "may contain traces of". Write names in ${languageName(input.lang)} but keep the product and brand names exactly as printed.`;
  return runStructured(
    'package_analysis',
    {
      system,
      messages: [{ role: 'user', parts: [image(input.base64, input.mimeType), { type: 'text', text: 'Read this package.' }] }],
      schema: PACKAGE_ANALYSIS_JSON,
      schemaName: 'package_analysis',
      temperature: 0,
      signal,
    },
    packageAnalysisSchema,
  );
}

// ------------------------------------------------------------------ Label OCR fallback (AI transcription)

/**
 * Used only when on-device / cloud OCR cannot read the table. Values are transcribed,
 * never computed: the deterministic code converts and validates them afterwards.
 */
export async function transcribeLabel(input: { base64: string; mimeType: string }, signal?: AbortSignal) {
  const system = `You transcribe nutrition declaration tables from photos, digit by digit. Copy numbers exactly as printed (decimal comma or point both fine), one value per column, in the order of the columns. Do not compute, convert or round anything. Ignore %RI / %AR / GDA columns. If a cell is empty or unreadable use null. "<0.5 g" -> 0.5 with less_than=true. Energy: put kJ in energy_kj and kcal in energy_kcal. Sodium and cholesterol in milligrams (convert only the unit g->mg when the label prints sodium in g). If the table is not legible set legible=false.`;
  return runStructured(
    'label_transcription',
    {
      system,
      messages: [{ role: 'user', parts: [image(input.base64, input.mimeType), { type: 'text', text: 'Transcribe the nutrition table.' }] }],
      schema: LABEL_TRANSCRIPTION_JSON,
      schemaName: 'label_transcription',
      temperature: 0,
      signal,
    },
    labelTranscriptionSchema,
  );
}

/** Structured parsing of OCR text when the deterministic parser found too little. */
export async function parseLabelText(ocrText: string, signal?: AbortSignal) {
  const system = `You convert OCR text of a nutrition declaration table into structure. The OCR text may contain errors (O instead of 0, broken lines, columns interleaved). Copy numbers as printed; do not compute or invent. Ignore %RI columns. Use null when a value is missing.`;
  return runStructured(
    'nutrition_parsing',
    {
      system,
      messages: [{ role: 'user', parts: [{ type: 'text', text: `OCR text:\n"""\n${ocrText.slice(0, 6000)}\n"""` }] }],
      schema: LABEL_TRANSCRIPTION_JSON,
      schemaName: 'label_transcription',
      temperature: 0,
      signal,
    },
    labelTranscriptionSchema,
  );
}

// ------------------------------------------------------------------ Ingredient analysis (AI enrichment)

export async function analyzeIngredientsAI(ingredientsText: string, lang: Lang, signal?: AbortSignal) {
  const system = `You analyse the ingredient list of a food product. Report only facts present in the text: main ingredients in order, allergens declared (EU Regulation 1169/2011 list), "may contain" traces, additives with E-number and name. No health judgements, no diagnoses, no scores. Notes only for neutral, factual information (e.g. "contiene alcol"). Write in ${languageName(lang)}.`;
  return runStructured(
    'ingredient_analysis',
    {
      system,
      messages: [{ role: 'user', parts: [{ type: 'text', text: ingredientsText.slice(0, 4000) }] }],
      schema: INGREDIENT_ANALYSIS_JSON,
      schemaName: 'ingredient_analysis',
      temperature: 0,
      signal,
    },
    ingredientAnalysisSchema,
  );
}

// ------------------------------------------------------------------ Meal analysis

export async function analyzeMeal(
  input: { mealName: string; lang: Lang; entries: { name: string; grams: number; kcal: number | null; protein: number | null; carbs: number | null; fat: number | null; fiber: number | null }[]; goalsText: string },
  signal?: AbortSignal,
) {
  const system = `You describe the nutritional composition of a logged meal in a neutral, factual, non-judgemental way, in ${languageName(input.lang)}.
Never say "too much", "bad", "you should compensate", never moralise food, never suggest skipping meals. Use only the numbers provided; do not invent foods or values. At most 3 short observations (e.g. which component carries most of the energy, share of energy from fat, fibre content). Keep the summary to two sentences.`;
  return runStructured(
    'meal_analysis',
    {
      system,
      messages: [
        {
          role: 'user',
          parts: [{ type: 'text', text: JSON.stringify({ meal: input.mealName, items: input.entries, daily_goals: input.goalsText }) }],
        },
      ],
      schema: MEAL_ANALYSIS_JSON,
      schemaName: 'meal_analysis',
      temperature: 0.3,
      signal,
    },
    mealAnalysisSchema,
  );
}
