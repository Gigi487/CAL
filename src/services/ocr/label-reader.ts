import type { NutrientKey, OcrProviderId } from '@/types/domain';
import { getAIConfig } from '@/services/ai/client';
import { transcribeLabel } from '@/services/ai/tasks';
import type { LabelTranscription } from '@/services/ai/schemas';
import { imageForAi } from '@/services/images';
import { AppError, logError } from '@/utils/errors';
import { parseNutritionLabel, type LabelColumn, type ParsedLabel, type ParsedNutrientRow } from './label-parser';
import { googleVisionOcr, mlkitOcr, prepareForOcr } from './providers';

/**
 * Nutrition-label pipeline:
 *   preprocess (orientation, crop to the framing guide, grayscale, contrast)
 *   -> OCR (ML Kit on-device, or Google Vision)
 *   -> deterministic parsing + validation
 *   -> AI transcription only as a fallback when OCR cannot read the table.
 */

export interface LabelReadResult {
  parsed: ParsedLabel;
  /** 'ocr' values are provenance 'label'; 'ai' values are 'label_ai'. */
  method: 'ocr' | 'ai';
  provider: string;
  /** Image actually read (enhanced), for the preview. */
  imageUri: string;
}

const GOOD_ENOUGH = 0.71; // 5 of 7 core nutrients
const ACCEPTABLE = 0.42; // 3 of 7

export async function readNutritionLabel(
  photoUri: string,
  options: {
    crop?: { x: number; y: number; width: number; height: number } | null;
    preferred?: OcrProviderId | null;
    allowAi?: boolean;
    signal?: AbortSignal;
  } = {},
): Promise<LabelReadResult> {
  const preferred = options.preferred ?? 'mlkit';
  const { enhanced, plain } = await prepareForOcr(photoUri, options.crop);
  let best: LabelReadResult | null = null;

  const consider = (r: LabelReadResult) => {
    if (!best || r.parsed.score > best.parsed.score) best = r;
  };

  if (preferred !== 'ai') {
    const chain = preferred === 'google-vision' ? [googleVisionOcr, mlkitOcr] : [mlkitOcr, googleVisionOcr];
    for (const provider of chain) {
      if (!(await provider.isAvailable())) continue;
      try {
        // The enhanced image usually reads better; glossy or dark packs sometimes don't.
        for (const uri of [enhanced, plain]) {
          const doc = await provider.recognize(uri, { signal: options.signal });
          consider({ parsed: parseNutritionLabel(doc), method: 'ocr', provider: provider.id, imageUri: uri });
          if (best && (best as LabelReadResult).parsed.score >= GOOD_ENOUGH) break;
        }
      } catch (e) {
        logError(`ocr:${provider.id}`, e);
      }
      if (best && (best as LabelReadResult).parsed.score >= GOOD_ENOUGH) break;
    }
  }

  const current = best as LabelReadResult | null;
  if (current && current.parsed.score >= ACCEPTABLE) return current;

  if (options.allowAi !== false && (await getAIConfig())) {
    try {
      const img = await imageForAi(plain);
      const { data } = await transcribeLabel({ base64: img.base64, mimeType: img.mimeType }, options.signal);
      if (data.legible && data.rows.length > 0) {
        const parsed = transcriptionToParsed(data, current?.parsed.rawText ?? '');
        if (!current || parsed.score > current.parsed.score) return { parsed, method: 'ai', provider: 'ai', imageUri: plain };
      }
    } catch (e) {
      logError('ocr:ai', e);
      if (!current) throw e;
    }
  }

  if (current && current.parsed.rows.length > 0) return current;
  throw new AppError(current ? 'label_not_found' : 'ocr_unavailable');
}

const AI_NUTRIENT: Record<LabelTranscription['rows'][number]['nutrient'], NutrientKey> = {
  energy_kj: 'energyKj',
  energy_kcal: 'energyKcal',
  fat: 'fat',
  saturated_fat: 'saturatedFat',
  carbohydrates: 'carbs',
  sugars: 'sugars',
  fiber: 'fiber',
  protein: 'protein',
  salt: 'salt',
  sodium_mg: 'sodium',
  cholesterol_mg: 'cholesterol',
};

/** Same shape as the OCR parser output, so the confirmation screen handles both. */
export function transcriptionToParsed(t: LabelTranscription, rawText: string): ParsedLabel {
  const columns: LabelColumn[] = t.columns.map((c, index) => ({
    index,
    basis:
      c.basis === 'per_100g' ? 'per100g' : c.basis === 'per_100ml' ? 'per100ml' : c.basis === 'per_package' ? 'package' : 'serving',
    quantity: c.basis === 'per_100g' || c.basis === 'per_100ml' ? 100 : (c.quantity ?? (c.basis === 'per_serving' ? (t.serving_size?.amount ?? null) : null)),
    quantityUnit: (c.unit as 'g' | 'ml' | null) ?? (c.basis === 'per_100ml' ? 'ml' : 'g'),
    header: c.header,
    xCenter: null,
  }));
  const rows: ParsedNutrientRow[] = [];
  for (const r of t.rows) {
    const key = AI_NUTRIENT[r.nutrient];
    if (rows.some((x) => x.nutrient === key)) continue;
    rows.push({
      nutrient: key,
      label: r.nutrient,
      cells: columns.map((_, i) => {
        const v = r.values[i];
        if (v == null) return null;
        return r.less_than ? { value: 0, lessThan: v, raw: `<${v}` } : { value: v, lessThan: null, raw: String(v) };
      }),
      confidence: t.confidence,
    });
  }
  const defaultColumn = Math.max(0, columns.findIndex((c) => c.basis === 'per100g' || c.basis === 'per100ml'));
  const core: NutrientKey[] = ['energyKcal', 'fat', 'saturatedFat', 'carbs', 'sugars', 'protein', 'salt'];
  const found = new Set(rows.filter((r) => r.cells[defaultColumn]).map((r) => r.nutrient));
  return {
    columns,
    rows,
    basisUnit: columns.some((c) => c.basis === 'per100ml') ? 'ml' : 'g',
    servingSize: t.serving_size ? { amount: t.serving_size.amount, unit: t.serving_size.unit, label: t.serving_size.label } : null,
    packageSize: null,
    region: null,
    score: core.filter((k) => found.has(k)).length / core.length,
    defaultColumn,
    ingredientsText: null,
    rawText,
  };
}
