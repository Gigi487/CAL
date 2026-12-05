import { AppError, logError } from '@/utils/errors';
import { parseNutritionLabel, type ParsedLabel } from './label-parser';
import { mlkitOcr, prepareForOcr } from './providers';

/**
 * Nutrition-label pipeline, entirely on the phone:
 *   preprocess (orientation, crop to the framing guide, grayscale, contrast)
 *   -> OCR (Google ML Kit, on-device)
 *   -> deterministic parsing + validation.
 */

export interface LabelReadResult {
  parsed: ParsedLabel;
  /** Image actually read (enhanced or plain), for the preview. */
  imageUri: string;
}

const GOOD_ENOUGH = 0.71; // 5 of 7 core nutrients
const ACCEPTABLE = 0.42; // 3 of 7

export async function readNutritionLabel(
  photoUri: string,
  options: { crop?: { x: number; y: number; width: number; height: number } | null; signal?: AbortSignal } = {},
): Promise<LabelReadResult> {
  if (!(await mlkitOcr.isAvailable())) throw new AppError('ocr_unavailable');
  const { enhanced, plain } = await prepareForOcr(photoUri, options.crop);
  let best: LabelReadResult | null = null;
  let failure: unknown = null;

  // The enhanced image usually reads better; glossy or dark packs sometimes don't.
  for (const uri of [enhanced, plain]) {
    if (options.signal?.aborted) break;
    try {
      const doc = await mlkitOcr.recognize(uri, { signal: options.signal });
      const parsed = parseNutritionLabel(doc);
      if (!best || parsed.score > best.parsed.score) best = { parsed, imageUri: uri };
      if (parsed.score >= GOOD_ENOUGH) break;
    } catch (e) {
      logError('ocr:mlkit', e);
      failure = e;
    }
  }

  const result = best as LabelReadResult | null;
  if (result && (result.parsed.score >= ACCEPTABLE || result.parsed.rows.length > 0)) return result;
  if (!result && failure instanceof AppError) throw failure;
  throw new AppError(result ? 'label_not_found' : 'ocr_failed');
}
