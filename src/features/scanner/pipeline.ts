import { scanFromURLAsync } from 'expo-camera';
import { repos } from '@/database/client';
import { analyzePackage, recognizeFood } from '@/services/ai/tasks';
import type { AINutritionPer100, FoodRecognition, PackageAnalysis } from '@/services/ai/schemas';
import { lookupBarcode, isValidBarcode, normalizeBarcode, type BarcodeLookup } from '@/services/external-food';
import { imageForAi } from '@/services/images';
import { completeNutrients, scaleNutrients } from '@/services/nutrition/calc';
import { readNutritionLabel, type LabelReadResult } from '@/services/ocr/label-reader';
import type { Food, NutrientValues, OcrProviderId, ValueSources } from '@/types/domain';
import { logError } from '@/utils/errors';
import { tokenSimilarity } from '@/utils/text';
import type { ScanSession } from './store';

export type PipelineStep = 'preparing' | 'reading' | 'parsing' | 'recognizing' | 'matching' | 'package';

export function aiNutritionToValues(n: AINutritionPer100 | null | undefined): NutrientValues {
  if (!n) return {};
  return {
    energyKcal: n.calories,
    protein: n.protein,
    carbs: n.carbohydrates,
    sugars: n.sugars,
    fat: n.fat,
    saturatedFat: n.saturated_fat,
    fiber: n.fiber,
    salt: n.salt,
  };
}

const markAll = (values: NutrientValues, source: ValueSources[keyof ValueSources]): ValueSources =>
  Object.fromEntries(Object.entries(values).filter(([, v]) => v != null).map(([k]) => [k, source]));

// ------------------------------------------------------------------ label

export async function runLabelScan(session: ScanSession, ocrProvider: OcrProviderId | null, onStep: (s: PipelineStep) => void, signal?: AbortSignal): Promise<LabelReadResult> {
  onStep('preparing');
  const timer = setTimeout(() => onStep('reading'), 400);
  try {
    const result = await readNutritionLabel(session.photoUri, { crop: session.crop, preferred: ocrProvider, allowAi: true, signal });
    onStep('parsing');
    return result;
  } finally {
    clearTimeout(timer);
  }
}

// ------------------------------------------------------------------ dish / single food

export interface ReviewItem {
  key: string;
  name: string;
  grams: number;
  per100: NutrientValues;
  sources: ValueSources;
  origin: 'database' | 'ai';
  matchedFoodId: string | null;
  matchedName: string | null;
  aiPer100: NutrientValues;
  confidence: number;
  cookingMethod: string | null;
  isCondiment: boolean;
}

/** Per-100 g values of a food, converting a per-100 ml basis with its density. */
export function per100gOf(food: Food): NutrientValues {
  if (food.basis === '100g') return food.nutrients;
  const density = food.density && food.density > 0 ? food.density : 1;
  return scaleNutrients(food.nutrients, 100 / density, 100);
}

/**
 * Looks for the AI-named food in the local database. Database values (real reference
 * figures) are preferred to the model's estimates; the weight stays an estimate.
 */
export function matchFood(name: string): Food | null {
  const candidates = repos.foods.search(name, { limit: 8 });
  let best: { food: Food; score: number } | null = null;
  for (const c of candidates) {
    const score = Math.max(tokenSimilarity(name, c.food.name), c.food.altName ? tokenSimilarity(name, c.food.altName) : 0);
    const bonus = c.food.source === 'generic' || c.food.source === 'user' || c.food.source === 'recipe' ? 0.05 : 0;
    if (!best || score + bonus > best.score) best = { food: c.food, score: score + bonus };
  }
  return best && best.score >= 0.5 ? best.food : null;
}

export function itemFromMatch(base: Omit<ReviewItem, 'per100' | 'sources' | 'origin' | 'matchedFoodId' | 'matchedName'>, food: Food | null): ReviewItem {
  if (food) {
    const per100 = per100gOf(food);
    return { ...base, per100, sources: markAll(per100, 'database'), origin: 'database', matchedFoodId: food.id, matchedName: food.name };
  }
  const { values, sources } = completeNutrients(base.aiPer100, markAll(base.aiPer100, 'estimated'), { deriveEnergyFromMacros: true });
  return { ...base, per100: values, sources, origin: 'ai', matchedFoodId: null, matchedName: null };
}

export async function runFoodScan(
  session: ScanSession,
  lang: 'it' | 'en',
  onStep: (s: PipelineStep) => void,
  signal?: AbortSignal,
): Promise<{ recognition: FoodRecognition; items: ReviewItem[] }> {
  onStep('preparing');
  const img = await imageForAi(session.photoUri);
  onStep('recognizing');
  const { data } = await recognizeFood({ base64: img.base64, mimeType: img.mimeType, mode: session.mode === 'single' ? 'single' : 'dish', lang }, signal);
  onStep('matching');
  const items = data.items.map((it, i) =>
    itemFromMatch(
      {
        key: `${i}-${it.name}`,
        name: it.variant ? `${it.name}` : it.name,
        grams: Math.round(it.estimated_weight_g),
        aiPer100: aiNutritionToValues(it.nutrition_per_100g),
        confidence: it.confidence,
        cookingMethod: it.cooking_method,
        isCondiment: it.is_condiment,
      },
      matchFood(it.name),
    ),
  );
  return { recognition: data, items };
}

// ------------------------------------------------------------------ package

export interface PackageScanResult {
  analysis: PackageAnalysis | null;
  analysisError: unknown;
  label: LabelReadResult | null;
  barcode: string | null;
  barcodeLookup: BarcodeLookup | null;
}

/**
 * Package photo: AI reads name/brand/ingredients; OCR independently looks for the
 * nutrition table; any barcode visible in the photo is looked up in Open Food Facts.
 * Numbers come from the database or OCR first, from the AI reading last.
 */
export async function runPackageScan(session: ScanSession, lang: 'it' | 'en', ocrProvider: OcrProviderId | null, onStep: (s: PipelineStep) => void, signal?: AbortSignal): Promise<PackageScanResult> {
  onStep('preparing');
  const img = await imageForAi(session.photoUri);
  onStep('package');

  const barcodeTask = (async () => {
    try {
      const found = await scanFromURLAsync(session.photoUri, ['ean13', 'ean8', 'upc_a', 'upc_e']);
      const code = found.map((b) => normalizeBarcode(b.data)).find(isValidBarcode) ?? session.barcode;
      if (!code) return { code: null, lookup: null };
      return { code, lookup: await lookupBarcode(repos, code, lang, signal) };
    } catch (e) {
      logError('package:barcode', e);
      return { code: session.barcode, lookup: null };
    }
  })();

  const labelTask = readNutritionLabel(session.photoUri, { preferred: ocrProvider, allowAi: false, signal }).catch((e) => {
    logError('package:ocr', e);
    return null;
  });

  let analysis: PackageAnalysis | null = null;
  let analysisError: unknown = null;
  try {
    analysis = (await analyzePackage({ base64: img.base64, mimeType: img.mimeType, lang }, signal)).data;
  } catch (e) {
    analysisError = e;
  }
  const [label, bc] = await Promise.all([labelTask, barcodeTask]);
  return { analysis, analysisError, label: label && label.parsed.score >= 0.42 ? label : null, barcode: bc.code ?? analysis?.barcode ?? null, barcodeLookup: bc.lookup };
}
