import { AppError } from '@/utils/errors';
import { fetchWithTimeout } from '@/services/network';
import type { AIPart, AIProvider, AIRequest, ProviderCredentials } from '../types';

const BASE = 'https://api.anthropic.com/v1';
const VERSION = '2023-06-01';

const toContent = (parts: AIPart[]) =>
  parts.map((p) =>
    p.type === 'text'
      ? { type: 'text', text: p.text }
      : { type: 'image', source: { type: 'base64', media_type: p.mimeType, data: p.base64 } },
  );

/**
 * Anthropic Messages API. Structured output is obtained by forcing a single tool whose
 * input schema is the expected result: the model must answer with a tool call whose
 * `input` is the JSON object.
 */
export const anthropicProvider: AIProvider = {
  id: 'anthropic',
  label: 'Anthropic Claude',
  defaultModel: 'claude-sonnet-5-5',

  async listModels(apiKey: string): Promise<string[]> {
    const res = await fetchWithTimeout(`${BASE}/models?limit=100`, {
      headers: { 'x-api-key': apiKey, 'anthropic-version': VERSION },
      timeoutMs: 15000,
    });
    if (!res.ok) throw new AppError('provider_unavailable', `HTTP ${res.status}`);
    const json = (await res.json()) as { data?: { id: string }[] };
    return (json.data ?? []).map((m) => m.id);
  },

  async generate(req: AIRequest, cred: ProviderCredentials) {
    const model = cred.model || this.defaultModel;
    const body: Record<string, unknown> = {
      model,
      max_tokens: req.maxOutputTokens ?? 4096,
      system: req.system,
      messages: req.messages.map((m) => ({ role: m.role, content: toContent(m.parts) })),
    };
    if (req.temperature != null) body.temperature = req.temperature;
    if (req.schema) {
      body.tools = [
        {
          name: req.schemaName ?? 'emit_result',
          description: 'Return the result. Always call this tool exactly once.',
          input_schema: req.schema,
        },
      ];
      body.tool_choice = { type: 'tool', name: req.schemaName ?? 'emit_result' };
    }
    const res = await fetchWithTimeout(`${BASE}/messages`, {
      method: 'POST',
      headers: { 'x-api-key': cred.apiKey, 'anthropic-version': VERSION, 'content-type': 'application/json' },
      body: JSON.stringify(body),
      timeoutMs: req.timeoutMs ?? 60000,
      signal: req.signal,
    });
    if (res.status === 404) throw new AppError('provider_unavailable', `Model ${model} not found`);
    if (res.status === 529) throw new AppError('provider_unavailable', 'Overloaded');
    if (!res.ok) throw new AppError(res.status === 400 ? 'invalid_response' : 'provider_unavailable', `HTTP ${res.status}`);
    const json = (await res.json()) as {
      content?: ({ type: 'text'; text: string } | { type: 'tool_use'; input: unknown })[];
    };
    const blocks = json.content ?? [];
    if (req.schema) {
      const tool = blocks.find((b) => b.type === 'tool_use') as { input: unknown } | undefined;
      if (!tool) throw new AppError('invalid_response', 'No tool call');
      return { text: JSON.stringify(tool.input), model };
    }
    const text = blocks
      .filter((b) => b.type === 'text')
      .map((b) => (b as { text: string }).text)
      .join('')
      .trim();
    if (!text) throw new AppError('invalid_response', 'Empty response');
    return { text, model };
  },
};
