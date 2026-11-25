export interface OcrFrame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface OcrLine {
  text: string;
  frame?: OcrFrame | null;
  /** Degrees, as reported by the recogniser. */
  angle?: number | null;
  confidence?: number | null;
}

/** Provider-independent OCR output. Lines keep their geometry when the provider has it. */
export interface OcrDocument {
  text: string;
  width?: number;
  height?: number;
  lines: OcrLine[];
  provider: 'mlkit' | 'google-vision' | 'ai';
}

export interface OcrProvider {
  readonly id: OcrDocument['provider'];
  isAvailable(): Promise<boolean>;
  recognize(imageUri: string, options?: { signal?: AbortSignal }): Promise<OcrDocument>;
}
