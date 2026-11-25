import Constants from 'expo-constants';
import type { AIProviderId, OcrProviderId } from '@/types/domain';

interface Extra {
  ai?: { provider?: string; apiKey?: string; model?: string };
  ocr?: { provider?: string; googleVisionApiKey?: string };
  foodData?: { usdaApiKey?: string; offEnabled?: boolean };
}

const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

const asProvider = (v?: string): AIProviderId | null =>
  v === 'gemini' || v === 'anthropic' || v === 'openai' ? v : null;
const asOcr = (v?: string): OcrProviderId | null => (v === 'mlkit' || v === 'google-vision' || v === 'ai' ? v : null);

/** Build-time configuration from `.env` (see .env.example). Never contains defaults for keys. */
export const ENV = {
  aiProvider: asProvider(extra.ai?.provider) ?? 'gemini',
  aiApiKey: extra.ai?.apiKey || null,
  aiModel: extra.ai?.model || null,
  ocrProvider: asOcr(extra.ocr?.provider) ?? 'mlkit',
  googleVisionApiKey: extra.ocr?.googleVisionApiKey || null,
  usdaApiKey: extra.foodData?.usdaApiKey || null,
  offEnabled: extra.foodData?.offEnabled !== false,
} as const;

export const APP_USER_AGENT = 'Cal/1.0 (Android; personal nutrition diary)';
