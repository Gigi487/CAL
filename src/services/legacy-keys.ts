import * as SecureStore from 'expo-secure-store';
import type { Repositories } from '@/database/repositories';

/**
 * Up to version 1.0.1 Cal could keep API keys (AI providers, Google Vision, USDA) in the
 * Android Keystore. Those features are gone: the keys are deleted from the phone once,
 * on the first start of a version without them.
 */
const LEGACY_KEYS = ['ai_key_gemini', 'ai_key_anthropic', 'ai_key_openai', 'google_vision_key', 'usda_key'];
const DONE_KEY = 'legacy_keys_removed';

export async function removeLegacyKeys(repos: Repositories): Promise<void> {
  if (repos.meta.get(DONE_KEY) === '1') return;
  await Promise.all(LEGACY_KEYS.map((name) => SecureStore.deleteItemAsync(name).catch(() => undefined)));
  repos.meta.set(DONE_KEY, '1');
}
