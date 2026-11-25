import { AppError } from '@/utils/errors';
import { fetchWithTimeout } from '@/services/network';
import type { AIPart, AIProvider, AIRequest, ProviderCredentials } from '../types';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';

/**
 * Google Gemini over REST (generateContent).
 *
 * Why this provider is defensive:
 * - Thought tokens count against `maxOutputTokens`, and current Flash models think by
 *   default; a small budget returns an empty or truncated answer (finishReason
 *   MAX_TOKENS). Extraction tasks therefore ask for low thinking, get a generous output
 *   budget, and retry with more room when the answer is cut.
 * - A key may have no quota for the newest model (429 with "limit: 0") or the model may be
 *   gone or overloaded: the provider then tries the next usable Flash model instead of
 *   failing every request, and remembers the one that worked.
 * - Structured output uses `responseMimeType` + `responseJsonSchema`; if the API rejects the
 *   schema, it falls back to plain JSON mode (the caller validates with zod).
 * Errors keep Google's own short reason in `AppError.detail` so the UI can say why.
 */
type SchemaShape = 'responseJsonSchema' | 'mimeOnly';
type Thinking = 'low' | 'off';

const MAX_MODEL_TRIES = 4;
const STRUCTURED_MIN_TOKENS = 8192;
const TEXT_MIN_TOKENS = 2048;
const TOKEN_CEILING = 32768;

let workingShape: SchemaShape | null = null;
let preferred: { key: string; model: string; at: number } | null = null;
let listed: { key: string; models: string[]; at: number } | null = null;

const toParts = (parts: AIPart[]) =>
  parts.map((p) => (p.type === 'text' ? { text: p.text } : { inlineData: { mimeType: p.mimeType, data: p.base64 } }));

const versionOf = (name: string): number => {
  const m = /gemini-(\d+(?:\.\d+)?)/.exec(name);
  return m ? Number(m[1]) : 0;
};

const EXCLUDED = /image|tts|live|audio|embed|thinking|exp|robotics|computer|native|learnlm|aqa/;

/**
 * Usable generateContent models, best first: Flash (newest, stable before preview), then
 * Flash-Lite (cheaper and the most likely to be in a free tier). Pro models are left out:
 * slower and rarely in free quotas, they add nothing for label and photo extraction.
 */
export function rankModels(names: string[]): string[] {
  const clean = [...new Set(names.map((n) => n.replace(/^models\//, '')))]
    .filter((n) => /^gemini-/.test(n) && /flash/.test(n) && !EXCLUDED.test(n));
  const rank = (n: string) => (/lite/.test(n) ? 1 : 0);
  return clean.sort((a, b) => {
    const r = rank(a) - rank(b);
    if (r !== 0) return r;
    const v = versionOf(b) - versionOf(a);
    if (v !== 0) return v;
    const pa = /preview/.test(a) ? 1 : 0;
    const pb = /preview/.test(b) ? 1 : 0;
    if (pa !== pb) return pa - pb;
    return a.length - b.length;
  });
}

/** Picks the newest general-purpose Flash model the key can use. */
export function pickFlashModel(names: string[]): string | null {
  return rankModels(names).find((n) => !/lite/.test(n)) ?? rankModels(names)[0] ?? null;
}

/** Thinking settings by model generation: low effort for extraction, never an unknown field. */
export function thinkingConfigFor(model: string, mode: Thinking): Record<string, unknown> | undefined {
  if (mode === 'off') return undefined;
  const v = versionOf(model);
  if (v >= 3) return { thinkingLevel: 'low' };
  if (v >= 2.5 && !/lite/.test(model)) return { thinkingBudget: 1024 };
  return undefined;
}

interface GeminiErrorBody {
  code?: number;
  message?: string;
  status?: string;
}

type Failure = 'auth' | 'location' | 'next_model' | 'rate' | 'thinking' | 'schema' | 'other';

/** Turns an HTTP failure into what to do next. Exported for tests. */
export function classifyFailure(httpStatus: number, body: GeminiErrorBody): Failure {
  const msg = (body.message ?? '').toLowerCase();
  if (/api key not valid|api_key_invalid|api key expired|api key not found/.test(msg) || httpStatus === 401) return 'auth';
  if (/location is not supported|not available in your country|user location/.test(msg)) return 'location';
  if (httpStatus === 403) return 'auth';
  if (httpStatus === 404 || /is not found for api version|not supported for generatecontent|model .*not found|unsupported model|has been deprecated|no longer available/.test(msg)) return 'next_model';
  if (httpStatus === 429) return /limit: ?0\b|free_tier|free tier|exceeded your current quota|quota exceeded/.test(msg) ? 'next_model' : 'rate';
  if (httpStatus === 400 && /thinking/.test(msg)) return 'thinking';
  if (httpStatus === 400 && /schema|response_?json|response_?mime|unknown name|invalid json payload|cannot find field/.test(msg)) return 'schema';
  if (httpStatus >= 500) return 'next_model';
  return 'other';
}

const detailOf = (model: string, httpStatus: number, body: GeminiErrorBody) =>
  `${model} · HTTP ${httpStatus}${body.status ? ` ${body.status}` : ''}${body.message ? ` · ${body.message.replace(/\s+/g, ' ').slice(0, 200)}` : ''}`;

async function readError(res: Response): Promise<GeminiErrorBody> {
  try {
    const json = (await res.json()) as { error?: GeminiErrorBody };
    return json.error ?? {};
  } catch {
    return {};
  }
}

/** Marks a failure that another model may not have (no quota, gone, overloaded). */
class TryNextModel extends Error {
  constructor(readonly error: AppError) {
    super(error.message);
  }
}

async function callModel(model: string, req: AIRequest, apiKey: string): Promise<{ text: string; model: string }> {
  const contents = req.messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: toParts(m.parts) }));
  const shapes: SchemaShape[] = req.schema ? (workingShape === 'mimeOnly' ? ['mimeOnly'] : ['responseJsonSchema', 'mimeOnly']) : [];
  let thinking: Thinking = 'low';
  let maxTokens = Math.min(TOKEN_CEILING, Math.max(req.maxOutputTokens ?? 0, req.schema ? STRUCTURED_MIN_TOKENS : TEXT_MIN_TOKENS));
  let lastDetail = '';

  for (let attempt = 0; attempt < 5; attempt++) {
    const shape = shapes[0];
    const generationConfig: Record<string, unknown> = { temperature: req.temperature ?? 0.2, maxOutputTokens: maxTokens };
    if (shape) generationConfig.responseMimeType = 'application/json';
    if (shape === 'responseJsonSchema') generationConfig.responseJsonSchema = req.schema;
    const thinkingConfig = thinkingConfigFor(model, thinking);
    if (thinkingConfig) generationConfig.thinkingConfig = thinkingConfig;

    const res = await fetchWithTimeout(`${BASE}/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': apiKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: req.system }] }, contents, generationConfig }),
      timeoutMs: req.timeoutMs ?? 60000,
      signal: req.signal,
      rawErrors: true,
    });

    if (!res.ok) {
      const body = await readError(res);
      const detail = detailOf(model, res.status, body);
      lastDetail = detail;
      switch (classifyFailure(res.status, body)) {
        case 'auth':
          throw new AppError('provider_auth', detail, { detail });
        case 'location':
          throw new AppError('provider_unavailable', detail, { detail, retryable: false });
        case 'next_model':
          throw new TryNextModel(new AppError(res.status === 429 ? 'rate_limited' : 'provider_unavailable', detail, { detail }));
        case 'rate':
          throw new AppError('rate_limited', detail, { detail });
        case 'thinking':
          if (thinking === 'off') throw new AppError('invalid_response', detail, { detail });
          thinking = 'off';
          continue;
        case 'schema':
          if (shapes.length <= 1) throw new AppError('invalid_response', detail, { detail });
          shapes.shift();
          continue;
        default:
          throw new AppError('invalid_response', detail, { detail, retryable: false });
      }
    }

    const json = (await res.json()) as {
      candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
      promptFeedback?: { blockReason?: string };
    };
    if (json.promptFeedback?.blockReason) {
      const detail = `${model} · blocked: ${json.promptFeedback.blockReason}`;
      throw new AppError('invalid_response', detail, { detail, retryable: false });
    }
    const cand = json.candidates?.[0];
    const text = (cand?.content?.parts ?? [])
      .filter((p) => !p.thought)
      .map((p) => p.text ?? '')
      .join('')
      .trim();
    // Cut off while thinking or writing: give it room and think less, then ask again.
    if (cand?.finishReason === 'MAX_TOKENS' && maxTokens < TOKEN_CEILING) {
      maxTokens = Math.min(TOKEN_CEILING, maxTokens * 2);
      lastDetail = `${model} · MAX_TOKENS`;
      continue;
    }
    if (!text) {
      const detail = `${model} · empty answer (${cand?.finishReason ?? 'no candidate'})`;
      throw new AppError('invalid_response', detail, { detail });
    }
    if (req.schema && shape) workingShape = shape;
    return { text, model };
  }
  throw new AppError('invalid_response', lastDetail, { detail: lastDetail });
}

export const geminiProvider: AIProvider = {
  id: 'gemini',
  label: 'Google Gemini',
  defaultModel: 'gemini-flash-latest',

  async listModels(apiKey: string): Promise<string[]> {
    if (listed && listed.key === apiKey && Date.now() - listed.at < 3_600_000) return listed.models;
    const res = await fetchWithTimeout(`${BASE}/models?pageSize=1000`, {
      headers: { 'x-goog-api-key': apiKey },
      timeoutMs: 15000,
      rawErrors: true,
    });
    if (!res.ok) {
      const body = await readError(res);
      const detail = detailOf('models.list', res.status, body);
      const kind = classifyFailure(res.status, body);
      if (kind === 'auth' || res.status === 400) throw new AppError('provider_auth', detail, { detail });
      throw new AppError(kind === 'rate' ? 'rate_limited' : 'provider_unavailable', detail, { detail });
    }
    const json = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
    const models = (json.models ?? []).filter((m) => m.supportedGenerationMethods?.includes('generateContent')).map((m) => m.name.replace(/^models\//, ''));
    listed = { key: apiKey, models, at: Date.now() };
    return models;
  },

  async generate(req: AIRequest, cred: ProviderCredentials) {
    // Candidates: the model the user chose, the one that last worked, then the ranked list.
    const queue: string[] = [];
    if (cred.model) queue.push(cred.model);
    if (preferred && preferred.key === cred.apiKey && Date.now() - preferred.at < 86_400_000) queue.push(preferred.model);
    try {
      queue.push(...rankModels(await this.listModels(cred.apiKey)));
    } catch (e) {
      if (e instanceof AppError && e.code === 'provider_auth') throw e;
      // Listing failed (offline blip, quota on list): fall back to the alias.
    }
    queue.push(this.defaultModel);
    const models = [...new Set(queue)].slice(0, MAX_MODEL_TRIES);

    let last: AppError | null = null;
    for (const model of models) {
      try {
        const out = await callModel(model, req, cred.apiKey);
        preferred = { key: cred.apiKey, model, at: Date.now() };
        return out;
      } catch (e) {
        if (e instanceof TryNextModel) {
          last = e.error;
          continue;
        }
        throw e;
      }
    }
    throw last ?? new AppError('provider_unavailable');
  },
};

/** Test hook: forget remembered model, list and schema shape. */
export function resetGeminiState(): void {
  workingShape = null;
  preferred = null;
  listed = null;
}
