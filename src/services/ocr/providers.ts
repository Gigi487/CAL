import { isMlkitOcrAvailable, preprocessImage, recognizeText } from 'mlkit-ocr';
import { getGoogleVisionKey } from '@/services/secrets';
import { fetchWithTimeout, isOnline } from '@/services/network';
import { imageForAi } from '@/services/images';
import { AppError } from '@/utils/errors';
import type { OcrDocument, OcrFrame, OcrLine, OcrProvider } from './types';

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

// ------------------------------------------------------------------ Google Cloud Vision (optional)

interface VisionVertex {
  x?: number;
  y?: number;
}
interface VisionSymbol {
  text: string;
  property?: { detectedBreak?: { type?: string } };
}
interface VisionWord {
  boundingBox?: { vertices?: VisionVertex[] };
  symbols?: VisionSymbol[];
  confidence?: number;
}

function boxOf(vertices: VisionVertex[] = []): OcrFrame | null {
  if (vertices.length === 0) return null;
  const xs = vertices.map((v) => v.x ?? 0);
  const ys = vertices.map((v) => v.y ?? 0);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}

export const googleVisionOcr: OcrProvider = {
  id: 'google-vision',
  async isAvailable() {
    return Boolean(await getGoogleVisionKey());
  },
  async recognize(imageUri: string, options): Promise<OcrDocument> {
    const key = await getGoogleVisionKey();
    if (!key) throw new AppError('provider_not_configured');
    if (!(await isOnline())) throw new AppError('offline');
    const img = await imageForAi(imageUri);
    const res = await fetchWithTimeout(`https://vision.googleapis.com/v1/images:annotate?key=${encodeURIComponent(key)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        requests: [
          {
            image: { content: img.base64 },
            features: [{ type: 'DOCUMENT_TEXT_DETECTION' }],
            imageContext: { languageHints: ['it', 'en', 'fr', 'de', 'es'] },
          },
        ],
      }),
      timeoutMs: 30000,
      signal: options?.signal,
    });
    if (!res.ok) throw new AppError(res.status === 400 ? 'ocr_failed' : 'provider_unavailable', `HTTP ${res.status}`);
    const json = (await res.json()) as {
      responses?: {
        fullTextAnnotation?: { text?: string; pages?: { blocks?: { paragraphs?: { words?: VisionWord[] }[] }[] }[] };
        error?: { message?: string };
      }[];
    };
    const r = json.responses?.[0];
    if (r?.error) throw new AppError('ocr_failed', r.error.message);
    const lines: OcrLine[] = [];
    for (const page of r?.fullTextAnnotation?.pages ?? []) {
      for (const block of page.blocks ?? []) {
        for (const para of block.paragraphs ?? []) {
          let text = '';
          let frame: OcrFrame | null = null;
          let conf: number[] = [];
          const flush = () => {
            if (text.trim()) lines.push({ text: text.trim(), frame, confidence: conf.length ? conf.reduce((a, b) => a + b, 0) / conf.length : null });
            text = '';
            frame = null;
            conf = [];
          };
          for (const word of para.words ?? []) {
            const wb = boxOf(word.boundingBox?.vertices);
            if (wb) {
              frame = frame
                ? {
                    x: Math.min(frame.x, wb.x),
                    y: Math.min(frame.y, wb.y),
                    width: Math.max(frame.x + frame.width, wb.x + wb.width) - Math.min(frame.x, wb.x),
                    height: Math.max(frame.y + frame.height, wb.y + wb.height) - Math.min(frame.y, wb.y),
                  }
                : wb;
            }
            if (word.confidence != null) conf.push(word.confidence);
            for (const sym of word.symbols ?? []) {
              text += sym.text;
              const br = sym.property?.detectedBreak?.type;
              if (br === 'SPACE' || br === 'SURE_SPACE') text += ' ';
              if (br === 'EOL_SURE_SPACE' || br === 'LINE_BREAK') flush();
            }
          }
          flush();
        }
      }
    }
    return { text: r?.fullTextAnnotation?.text ?? lines.map((l) => l.text).join('\n'), width: img.width, height: img.height, lines, provider: 'google-vision' };
  },
};
