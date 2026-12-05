import { readNutritionLabel, type LabelReadResult } from '@/services/ocr/label-reader';
import type { ScanSession } from './store';

export type PipelineStep = 'preparing' | 'reading' | 'parsing';

/** Reads the nutrition table of a captured photo with the on-device OCR. */
export async function runLabelScan(session: ScanSession, onStep: (s: PipelineStep) => void, signal?: AbortSignal): Promise<LabelReadResult> {
  onStep('preparing');
  const timer = setTimeout(() => onStep('reading'), 400);
  try {
    const result = await readNutritionLabel(session.photoUri, { crop: session.crop, signal });
    onStep('parsing');
    return result;
  } finally {
    clearTimeout(timer);
  }
}
