import { requireOptionalNativeModule } from 'expo-modules-core';

export interface OcrFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface NativeOcrElement {
  text: string;
  frame: OcrFrame | null;
  confidence: number;
}

export interface NativeOcrLine {
  text: string;
  frame: OcrFrame | null;
  angle: number;
  confidence: number;
  elements: NativeOcrElement[];
}

export interface NativeOcrBlock {
  text: string;
  frame: OcrFrame | null;
  lines: NativeOcrLine[];
}

export interface NativeOcrResult {
  text: string;
  width: number;
  height: number;
  rotation: number;
  blocks: NativeOcrBlock[];
}

export interface PreprocessOptions {
  maxDimension?: number;
  enhanceContrast?: boolean;
  grayscale?: boolean;
  /** Normalised 0..1 crop rectangle on the upright image. */
  crop?: { x: number; y: number; width: number; height: number } | null;
  quality?: number;
}

export interface PreprocessResult {
  uri: string;
  width: number;
  height: number;
}

interface MlkitOcrNativeModule {
  isAvailable: boolean;
  preprocess(uri: string, options: PreprocessOptions): Promise<PreprocessResult>;
  recognize(uri: string): Promise<NativeOcrResult>;
}

/**
 * The module exists only in builds that include native code (`expo run:android`,
 * release APK). In Expo Go it resolves to null and the OCR layer falls back to the
 * cloud providers.
 */
const native = requireOptionalNativeModule<MlkitOcrNativeModule>('MlkitOcr');

export const isMlkitOcrAvailable = (): boolean => native != null;

export function preprocessImage(uri: string, options: PreprocessOptions = {}): Promise<PreprocessResult> {
  if (!native) throw new Error('MlkitOcr native module is not available in this build');
  return native.preprocess(uri, {
    maxDimension: 2400,
    enhanceContrast: true,
    grayscale: true,
    crop: null,
    quality: 92,
    ...options,
  });
}

export function recognizeText(uri: string): Promise<NativeOcrResult> {
  if (!native) throw new Error('MlkitOcr native module is not available in this build');
  return native.recognize(uri);
}
