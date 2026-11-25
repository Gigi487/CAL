import { AppError } from '@/utils/errors';
import { classifyFailure, geminiProvider, rankModels, resetGeminiState, thinkingConfigFor } from '../providers/gemini';

jest.mock('@react-native-community/netinfo', () => ({ fetch: async () => ({ isConnected: true, isInternetReachable: true }) }));

type Reply = { status: number; body: unknown };
const json = (status: number, body: unknown): Reply => ({ status, body });
const ok = (text: string, finishReason = 'STOP') => json(200, { candidates: [{ content: { parts: [{ text }] }, finishReason }] });
const MODELS = json(200, {
  models: ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-2.5-pro', 'gemini-3.6-flash-image'].map((n) => ({
    name: `models/${n}`,
    supportedGenerationMethods: ['generateContent'],
  })),
});

let calls: { url: string; body: Record<string, unknown> | null }[] = [];
function mockFetch(replies: Reply[]) {
  const queue = [...replies];
  calls = [];
  global.fetch = jest.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), body: init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null });
    const next = queue.shift();
    if (!next) throw new Error(`unexpected fetch ${String(url)}`);
    return { ok: next.status >= 200 && next.status < 300, status: next.status, json: async () => next.body, text: async () => JSON.stringify(next.body) } as Response;
  }) as typeof fetch;
}

const request = { system: 'extract', messages: [{ role: 'user' as const, parts: [{ type: 'text' as const, text: 'label' }] }], schema: { type: 'object' } };
const generateCalls = () => calls.filter((c) => c.url.includes(':generateContent'));
const generationConfig = (i: number) => generateCalls()[i].body?.generationConfig as Record<string, unknown>;

beforeEach(() => resetGeminiState());

describe('gemini model ranking and thinking', () => {
  it('ranks Flash newest first, then Flash-Lite, leaving out image/pro models', () => {
    expect(rankModels(['models/gemini-3.5-flash-lite', 'models/gemini-3.6-flash', 'models/gemini-3.8-flash', 'models/gemini-3-flash-preview', 'models/gemini-2.5-pro', 'models/gemini-3.6-flash-image'])).toEqual([
      'gemini-3.8-flash',
      'gemini-3.6-flash',
      'gemini-3-flash-preview',
      'gemini-3.5-flash-lite',
    ]);
  });

  it('asks for low thinking in the shape each generation understands', () => {
    expect(thinkingConfigFor('gemini-3.8-flash', 'low')).toEqual({ thinkingLevel: 'low' });
    expect(thinkingConfigFor('gemini-2.5-flash', 'low')).toEqual({ thinkingBudget: 1024 });
    expect(thinkingConfigFor('gemini-2.5-flash-lite', 'low')).toBeUndefined();
    expect(thinkingConfigFor('gemini-flash-latest', 'low')).toBeUndefined();
    expect(thinkingConfigFor('gemini-3.8-flash', 'off')).toBeUndefined();
  });

  it('classifies Google errors into the next step', () => {
    expect(classifyFailure(429, { message: 'Quota exceeded for metric: generate_content_free_tier_requests, limit: 0, model: gemini-3.8-flash' })).toBe('next_model');
    expect(classifyFailure(429, { message: 'Resource has been exhausted (e.g. check quota).' })).toBe('rate');
    expect(classifyFailure(400, { message: 'API key not valid. Please pass a valid API key.' })).toBe('auth');
    expect(classifyFailure(403, { message: 'Method doesn\'t allow unregistered callers' })).toBe('auth');
    expect(classifyFailure(400, { message: 'User location is not supported for the API use.' })).toBe('location');
    expect(classifyFailure(404, { message: 'models/gemini-x is not found for API version v1beta' })).toBe('next_model');
    expect(classifyFailure(400, { message: 'Thinking level is not supported for this model.' })).toBe('thinking');
    expect(classifyFailure(400, { message: 'Invalid JSON payload received. Unknown name "responseJsonSchema"' })).toBe('schema');
    expect(classifyFailure(503, { message: 'The model is overloaded.' })).toBe('next_model');
  });
});

describe('geminiProvider.generate', () => {
  it('moves to the next model when the newest one has no quota for this key', async () => {
    mockFetch([MODELS, json(429, { error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Quota exceeded ... limit: 0, model: gemini-3.8-flash' } }), ok('{"ok":true}')]);
    const out = await geminiProvider.generate(request, { apiKey: 'k', model: null });
    expect(out).toEqual({ text: '{"ok":true}', model: 'gemini-3.6-flash' });
    expect(generateCalls().map((c) => c.url)).toEqual([expect.stringContaining('gemini-3.8-flash'), expect.stringContaining('gemini-3.6-flash')]);
    // Low thinking, JSON schema and a budget large enough that thoughts cannot starve the answer.
    expect(generationConfig(1)).toMatchObject({ thinkingConfig: { thinkingLevel: 'low' }, responseMimeType: 'application/json', responseJsonSchema: { type: 'object' } });
    expect(generationConfig(1).maxOutputTokens).toBeGreaterThanOrEqual(8192);
  });

  it('remembers the model that worked for the next request', async () => {
    mockFetch([MODELS, json(429, { error: { message: 'limit: 0' } }), ok('{"a":1}'), ok('{"b":2}')]);
    await geminiProvider.generate(request, { apiKey: 'k', model: null });
    const second = await geminiProvider.generate(request, { apiKey: 'k', model: null });
    expect(second.model).toBe('gemini-3.6-flash');
  });

  it('gives more room when the answer is cut by MAX_TOKENS', async () => {
    mockFetch([MODELS, json(200, { candidates: [{ content: { parts: [] }, finishReason: 'MAX_TOKENS' }] }), ok('{"ok":true}')]);
    const out = await geminiProvider.generate(request, { apiKey: 'k', model: null });
    expect(out.text).toBe('{"ok":true}');
    expect(generationConfig(1).maxOutputTokens).toBe((generationConfig(0).maxOutputTokens as number) * 2);
  });

  it('drops the thinking setting when a model rejects it', async () => {
    mockFetch([MODELS, json(400, { error: { status: 'INVALID_ARGUMENT', message: 'Thinking level is not supported for this model.' } }), ok('{"ok":true}')]);
    await geminiProvider.generate(request, { apiKey: 'k', model: null });
    expect(generationConfig(0).thinkingConfig).toBeDefined();
    expect(generationConfig(1).thinkingConfig).toBeUndefined();
  });

  it('falls back to plain JSON mode when the schema field is rejected', async () => {
    mockFetch([MODELS, json(400, { error: { message: 'Invalid JSON payload received. Unknown name "responseJsonSchema"' } }), ok('{"ok":true}')]);
    await geminiProvider.generate(request, { apiKey: 'k', model: null });
    expect(generationConfig(1).responseJsonSchema).toBeUndefined();
    expect(generationConfig(1).responseMimeType).toBe('application/json');
  });

  it('reports an unusable key with Google’s reason', async () => {
    mockFetch([json(403, { error: { code: 403, status: 'PERMISSION_DENIED', message: 'Generative Language API has not been used in project 123 before or it is disabled.' } })]);
    const err = (await geminiProvider.generate(request, { apiKey: 'k', model: null }).catch((e: unknown) => e)) as AppError;
    expect(err).toBeInstanceOf(AppError);
    expect(err.code).toBe('provider_auth');
    expect(err.detail).toContain('PERMISSION_DENIED');
    expect(err.detail).not.toContain('k ');
  });

  it('keeps the user’s chosen model first', async () => {
    mockFetch([MODELS, ok('{"ok":true}')]);
    const out = await geminiProvider.generate(request, { apiKey: 'k', model: 'gemini-3.5-flash-lite' });
    expect(out.model).toBe('gemini-3.5-flash-lite');
  });
});
