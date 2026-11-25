import { AppError } from '@/utils/errors';
import { fetchWithTimeout } from '@/services/network';
import type { AIPart, AIProvider, AIRequest, ProviderCredentials } from '../types';

const BASE = 'https://generativelanguage.googleapis.com/v1beta';

/**
 * Google Gemini over REST (generateContent).
 * Structured output: newer API revisions use `generationConfig.responseFormat`, older
 * ones `responseMimeType` + `responseJsonSchema`. The provider tries the first shape
 * and falls back on a 400 that rejects the field, remembering what worked.
 */
type SchemaShape = 'responseJsonSchema' | 'responseFormat' | 'mimeOnly';
let workingShape: SchemaShape | null = null;
let resolvedModel: { key: string; model: string; at: number } | null = null;

const toParts = (parts: AIPart[]) =>
  parts.map((p) => (p.type === 'text' ? { text: p.text } : { inlineData: { mimeType: p.mimeType, data: p.base64 } }));

function generationConfig(req: AIRequest, shape: SchemaShape): Record<string, unknown> {
  const base: Record<string, unknown> = {
    temperature: req.temperature ?? 0.2,
    maxOutputTokens: req.maxOutputTokens ?? 4096,
  };
  if (!req.schema) return base;
  if (shape === 'responseFormat') return { ...base, responseFormat: { text: { mimeType: 'APPLICATION_JSON', schema: req.schema } } };
  if (shape === 'responseJsonSchema') return { ...base, responseMimeType: 'application/json', responseJsonSchema: req.schema };
  return { ...base, responseMimeType: 'application/json' };
}

const versionOf = (name: string): number => {
  const m = /gemini-(\d+(?:\.\d+)?)/.exec(name);
  return m ? Number(m[1]) : 0;
};

/** Picks the newest general-purpose Flash model the key can use. */
export function pickFlashModel(names: string[]): string | null {
  const candidates = names
    .map((n) => n.replace(/^models\//, ''))
    .filter((n) => /^gemini-/.test(n) && /flash/.test(n))
    .filter((n) => !/lite|image|tts|live|audio|embed|thinking|exp|robotics|computer|native/.test(n));
  if (candidates.length === 0) return null;
  candidates.sort((a, b) => {
    const v = versionOf(b) - versionOf(a);
    if (v !== 0) return v;
    const pa = /preview/.test(a) ? 1 : 0;
    const pb = /preview/.test(b) ? 1 : 0;
    if (pa !== pb) return pa - pb;
    return a.length - b.length;
  });
  return candidates[0];
}

export const geminiProvider: AIProvider = {
  id: 'gemini',
  label: 'Google Gemini',
  defaultModel: 'gemini-flash-latest',

  async listModels(apiKey: string): Promise<string[]> {
    const res = await fetchWithTimeout(`${BASE}/models?pageSize=200`, {
      headers: { 'x-goog-api-key': apiKey },
      timeoutMs: 15000,
    });
    if (res.status === 400) throw new AppError('provider_auth', 'Invalid key');
    if (!res.ok) throw new AppError('provider_unavailable', `HTTP ${res.status}`);
    const json = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
    return (json.models ?? [])
      .filter((m) => m.supportedGenerationMethods?.includes('generateContent'))
      .map((m) => m.name.replace(/^models\//, ''));
  },

  async generate(req: AIRequest, cred: ProviderCredentials) {
    let model = cred.model;
    if (!model) {
      if (resolvedModel && resolvedModel.key === cred.apiKey && Date.now() - resolvedModel.at < 86_400_000) {
        model = resolvedModel.model;
      } else {
        try {
          model = pickFlashModel(await this.listModels(cred.apiKey)) ?? this.defaultModel;
        } catch (e) {
          if (e instanceof AppError && e.code === 'provider_auth') throw e;
          model = this.defaultModel;
        }
        resolvedModel = { key: cred.apiKey, model, at: Date.now() };
      }
    }

    const contents = req.messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: toParts(m.parts) }));
    const shapes: SchemaShape[] = req.schema
      ? workingShape
        ? [workingShape]
        : ['responseJsonSchema', 'responseFormat', 'mimeOnly']
      : ['mimeOnly'];

    let lastError: unknown;
    for (const shape of shapes) {
      const body = {
        systemInstruction: { parts: [{ text: req.system }] },
        contents,
        generationConfig: generationConfig(req, req.schema ? shape : 'mimeOnly'),
      };
      if (!req.schema) delete (body.generationConfig as Record<string, unknown>).responseMimeType;
      const res = await fetchWithTimeout(`${BASE}/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST',
        headers: { 'x-goog-api-key': cred.apiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        timeoutMs: req.timeoutMs ?? 45000,
        signal: req.signal,
      });
      if (res.status === 400) {
        const err = await res.text();
        if (/api key not valid|API_KEY_INVALID/i.test(err)) throw new AppError('provider_auth', 'Invalid key');
        if (/not found|is not supported|unsupported model/i.test(err) && !/field|schema|responseFormat|responseJsonSchema/i.test(err)) {
          throw new AppError('provider_unavailable', `Model ${model} unavailable`);
        }
        lastError = new AppError('invalid_response', `Gemini rejected request (${shape})`);
        continue;
      }
      if (res.status === 404) throw new AppError('provider_unavailable', `Model ${model} not found`);
      if (!res.ok) throw new AppError('provider_unavailable', `HTTP ${res.status}`);
      const json = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string; thought?: boolean }[] }; finishReason?: string }[];
        promptFeedback?: { blockReason?: string };
      };
      if (json.promptFeedback?.blockReason) throw new AppError('invalid_response', `Blocked: ${json.promptFeedback.blockReason}`);
      const cand = json.candidates?.[0];
      const text = (cand?.content?.parts ?? [])
        .filter((p) => !p.thought)
        .map((p) => p.text ?? '')
        .join('')
        .trim();
      if (!text) throw new AppError('invalid_response', `Empty response (${cand?.finishReason ?? 'unknown'})`);
      if (req.schema) workingShape = shape;
      return { text, model };
    }
    throw lastError ?? new AppError('invalid_response');
  },
};
