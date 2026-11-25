import * as SecureStore from 'expo-secure-store';
import { ENV } from '@/constants/env';
import type { AIProviderId } from '@/types/domain';

/**
 * API keys typed in the app live in the Android Keystore (expo-secure-store).
 * A key saved in the app always wins over the build-time `.env` key.
 */
type SecretName = `ai_key_${AIProviderId}` | 'google_vision_key' | 'usda_key';

const memory = new Map<SecretName, string | null>();

export async function getSecret(name: SecretName): Promise<string | null> {
  if (memory.has(name)) return memory.get(name) ?? null;
  try {
    const value = await SecureStore.getItemAsync(name);
    memory.set(name, value);
    return value;
  } catch {
    return null;
  }
}

export async function setSecret(name: SecretName, value: string | null): Promise<void> {
  const trimmed = value?.trim() || null;
  if (trimmed) await SecureStore.setItemAsync(name, trimmed);
  else await SecureStore.deleteItemAsync(name);
  memory.set(name, trimmed);
}

export async function getAiKey(provider: AIProviderId): Promise<{ key: string | null; origin: 'app' | 'env' | null }> {
  const stored = await getSecret(`ai_key_${provider}`);
  if (stored) return { key: stored, origin: 'app' };
  if (ENV.aiApiKey && ENV.aiProvider === provider) return { key: ENV.aiApiKey, origin: 'env' };
  return { key: null, origin: null };
}

export async function getGoogleVisionKey(): Promise<string | null> {
  return (await getSecret('google_vision_key')) ?? ENV.googleVisionApiKey;
}

export async function getUsdaKey(): Promise<string | null> {
  return (await getSecret('usda_key')) ?? ENV.usdaApiKey;
}

/** Masks a key for display: "AIza…k3Q9". */
export const maskKey = (key: string): string => (key.length <= 8 ? '••••' : `${key.slice(0, 4)}…${key.slice(-4)}`);
