import { AppError } from '@/utils/errors';
import { fetchWithTimeout } from '@/services/network';
import type { AIPart, AIProvider, AIRequest, ProviderCredentials } from '../types';

const BASE = 'https://api.openai.com/v1';

const toContent = (parts: AIPart[]) =>
  parts.map((p) =>
    p.type === 'text'
      ? { type: 'text', text: p.text }
      : { type: 'image_url', image_url: { url: `data:${p.mimeType};base64,${p.base64}`, detail: 'high' } },
  );

/** OpenAI Chat Completions with `response_format: json_schema` for structured output. */
export const openaiProvider: AIProvider = {
  id: 'openai',
  label: 'OpenAI',
  defaultModel: 'gpt-5-mini',

  async listModels(apiKey: string): Promise<string[]> {
    const res = await fetchWithTimeout(`${BASE}/models`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      timeoutMs: 15000,
    });
    if (!res.ok) throw new AppError('provider_unavailable', `HTTP ${res.status}`);
    const json = (await res.json()) as { data?: { id: string }[] };
    return (json.data ?? []).map((m) => m.id).filter((id) => /^(gpt|o\d)/.test(id));
  },

  async generate(req: AIRequest, cred: ProviderCredentials) {
    const model = cred.model || this.defaultModel;
    const messages = [
      { role: 'system', content: req.system },
      ...req.messages.map((m) => ({ role: m.role, content: m.role === 'assistant' ? m.parts.map((p) => (p.type === 'text' ? p.text : '')).join('') : toContent(m.parts) })),
    ];
    const body: Record<string, unknown> = {
      model,
      messages,
      max_completion_tokens: req.maxOutputTokens ?? 4096,
    };
    if (req.schema) {
      body.response_format = {
        type: 'json_schema',
        json_schema: { name: req.schemaName ?? 'result', schema: req.schema, strict: false },
      };
    }
    const res = await fetchWithTimeout(`${BASE}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${cred.apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      timeoutMs: req.timeoutMs ?? 60000,
      signal: req.signal,
    });
    if (res.status === 404) throw new AppError('provider_unavailable', `Model ${model} not found`);
    if (!res.ok) throw new AppError(res.status === 400 ? 'invalid_response' : 'provider_unavailable', `HTTP ${res.status}`);
    const json = (await res.json()) as { choices?: { message?: { content?: string | null; refusal?: string | null } }[] };
    const msg = json.choices?.[0]?.message;
    if (msg?.refusal) throw new AppError('invalid_response', 'Refused');
    const text = msg?.content?.trim();
    if (!text) throw new AppError('invalid_response', 'Empty response');
    return { text, model };
  },
};
