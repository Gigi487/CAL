import { isMlkitOcrAvailable, preprocessImage, recognizeText } from 'mlkit-ocr';
import { AppError } from '@/utils/errors';
import type { OcrDocument, OcrLine, OcrProvider } from './types';

// ------------------------------------------------------------------ ML Kit (on-device)

export const mlkitOcr: OcrProvider = {
  id: 'mlkit',
  async isAvailable() {
    return isMlkitOcrAvailable();
  },
  async recognize(imageUri: string): Promise<OcrDocument> {
    if (!isMlkitOcrAvailable()) throw new AppError('ocr_unavailable');
    try {
      const r = await recognizeText(imageUri);
      const lines: OcrLine[] = r.blocks.flatMap((b) =>
        b.lines.map((l) => ({ text: l.text, frame: l.frame, angle: l.angle, confidence: l.confidence })),
      );
      return { text: r.text, width: r.width, height: r.height, lines, provider: 'mlkit' };
    } catch (e) {
      throw new AppError('ocr_failed', String(e), { cause: e });
    }
  },
};

/** Orientation, downscale, optional crop, grayscale and contrast stretch (native). */
export async function prepareForOcr(
  uri: string,
  crop?: { x: number; y: number; width: number; height: number } | null,
): Promise<{ enhanced: string; plain: string }> {
  if (!isMlkitOcrAvailable()) return { enhanced: uri, plain: uri };
  const [enhanced, plain] = await Promise.all([
    preprocessImage(uri, { crop: crop ?? null, grayscale: true, enhanceContrast: true }),
    preprocessImage(uri, { crop: crop ?? null, grayscale: false, enhanceContrast: false, quality: 95 }),
  ]);
  return { enhanced: enhanced.uri, plain: plain.uri };
}
