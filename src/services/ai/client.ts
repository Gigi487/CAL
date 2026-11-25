import type { z } from 'zod';
import { ENV } from '@/constants/env';
import { getAiKey } from '@/services/secrets';
import { isOnline, withRetry } from '@/services/network';
import type { AIProviderId } from '@/types/domain';
import { AppError, logError } from '@/utils/errors';
import { extractJson } from './json';
import { anthropicProvider } from './providers/anthropic';
import { geminiProvider } from './providers/gemini';
import { openaiProvider } from './providers/openai';
import type { AIMessage, AIProvider, AIRequest, AITask } from './types';

export const PROVIDERS: Record<AIProviderId, AIProvider> = {
  gemini: geminiProvider,
  anthropic: anthropicProvider,
  openai: openaiProvider,
};

export interface AIConfig {
  provider: AIProvider;
  apiKey: string;
  model: string | null;
  keyOrigin: 'app' | 'env';
}

type SettingsResolver = () => { aiProvider: AIProviderId | null; aiModel: string | null };
let resolveSettings: SettingsResolver = () => ({ aiProvider: ENV.aiProvider, aiModel: ENV.aiModel });

/** Wired at app start so the AI layer reads the provider/model chosen in Profile. */
export function setAISettingsResolver(fn: SettingsResolver): void {
  resolveSettings = fn;
}

export async function getAIConfig(providerOverride?: AIProviderId): Promise<AIConfig | null> {
  const settings = resolveSettings();
  const id = providerOverride ?? settings.aiProvider ?? ENV.aiProvider;
  const { key, origin } = await getAiKey(id);
  if (!key || !origin) return null;
  const sameProvider = id === (settings.aiProvider ?? ENV.aiProvider);
  const model = sameProvider ? (settings.aiModel ?? (id === ENV.aiProvider ? ENV.aiModel : null)) : null;
  return { provider: PROVIDERS[id], apiKey: key, model, keyOrigin: origin };
}

export async function isAIConfigured(): Promise<boolean> {
  return (await getAIConfig()) != null;
}

/** Other providers that also have a key, used as fallback when the main one fails. */
async function fallbackConfigs(primary: AIProviderId): Promise<AIConfig[]> {
  const out: AIConfig[] = [];
  for (const id of Object.keys(PROVIDERS) as AIProviderId[]) {
    if (id === primary) continue;
    const cfg = await getAIConfig(id);
    if (cfg) out.push(cfg);
  }
  return out;
}

export interface StructuredResult<T> {
  data: T;
  provider: AIProviderId;
  model: string;
}

const describeIssues = (error: z.ZodError): string =>
  error.issues
    .slice(0, 8)
    .map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`)
    .join('; ');

async function runOnce<T>(cfg: AIConfig, request: AIRequest, schema: z.ZodType<T>): Promise<StructuredResult<T>> {
  const call = (req: AIRequest) =>
    withRetry(() => cfg.provider.generate(req, { apiKey: cfg.apiKey, model: cfg.model }), 3);

  const first = await call(request);
  const parsed = extractJson(first.text);
  const result = parsed != null ? schema.safeParse(parsed) : null;
  if (result?.success) return { data: result.data, provider: cfg.provider.id, model: first.model };

  // One repair round: show the model its output and what is wrong with it.
  const problem = parsed == null ? 'The reply was not valid JSON.' : `The JSON did not match the schema: ${describeIssues(result!.error)}`;
  const repair: AIRequest = {
    ...request,
    messages: [
      ...request.messages,
      { role: 'assistant', parts: [{ type: 'text', text: first.text.slice(0, 6000) }] },
      { role: 'user', parts: [{ type: 'text', text: `${problem} Reply again with only the corrected JSON object.` }] },
    ],
  };
  const second = await call(repair);
  const reparsed = extractJson(second.text);
  const retry = reparsed != null ? schema.safeParse(reparsed) : null;
  if (retry?.success) return { data: retry.data, provider: cfg.provider.id, model: second.model };
  throw new AppError('invalid_response', `Schema validation failed: ${retry ? describeIssues(retry.error) : 'not JSON'}`);
}

/**
 * Runs one AI task with structured JSON output: schema validation, retry with backoff,
 * timeout, one repair round for invalid JSON, then fallback to another configured
 * provider. Throws AppError with a user-presentable code.
 */
export async function runStructured<T>(
  task: AITask,
  request: AIRequest,
  schema: z.ZodType<T>,
): Promise<StructuredResult<T>> {
  const cfg = await getAIConfig();
  if (!cfg) throw new AppError('provider_not_configured');
  if (!(await isOnline())) throw new AppError('offline');
  try {
    return await runOnce(cfg, request, schema);
  } catch (e) {
    logError(`ai:${task}:${cfg.provider.id}`, e);
    const err = e instanceof AppError ? e : new AppError('provider_unavailable', String(e), { cause: e });
    if (err.code === 'offline' || request.signal?.aborted) throw err;
    for (const alt of await fallbackConfigs(cfg.provider.id)) {
      try {
        return await runOnce(alt, request, schema);
      } catch (altError) {
        logError(`ai:${task}:${alt.provider.id}`, altError);
      }
    }
    throw err;
  }
}

/** Free-text generation (assistant chat). */
export async function runChat(system: string, messages: AIMessage[], signal?: AbortSignal): Promise<{ text: string; provider: AIProviderId }> {
  const cfg = await getAIConfig();
  if (!cfg) throw new AppError('provider_not_configured');
  if (!(await isOnline())) throw new AppError('offline');
  const res = await withRetry(
    () => cfg.provider.generate({ system, messages, temperature: 0.4, maxOutputTokens: 1500, signal }, { apiKey: cfg.apiKey, model: cfg.model }),
    2,
  );
  return { text: res.text, provider: cfg.provider.id };
}

/**
 * Key check used by the settings screen: lists the models, then runs one tiny generation,
 * because a key can list models and still be unable to generate (no quota, region).
 */
export async function testProvider(id: AIProviderId, apiKey: string, model: string | null = null): Promise<{ ok: boolean; models: string[]; model: string }> {
  const provider = PROVIDERS[id];
  const models = await provider.listModels(apiKey);
  const res = await provider.generate(
    { system: 'You are a connectivity check. Reply with the single word OK.', messages: [{ role: 'user', parts: [{ type: 'text', text: 'OK?' }] }], maxOutputTokens: 256, timeoutMs: 30000 },
    { apiKey, model },
  );
  return { ok: true, models, model: res.model };
}
