import type { AIProviderId } from '@/types/domain';

export type AIPart = { type: 'text'; text: string } | { type: 'image'; base64: string; mimeType: string };

export interface AIMessage {
  role: 'user' | 'assistant';
  parts: AIPart[];
}

export interface AIRequest {
  system: string;
  messages: AIMessage[];
  /** JSON Schema of the expected output. When present the provider is asked for JSON. */
  schema?: Record<string, unknown>;
  schemaName?: string;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  signal?: AbortSignal;
}

export interface ProviderCredentials {
  apiKey: string;
  model: string | null;
}

export interface AIProvider {
  readonly id: AIProviderId;
  readonly label: string;
  /** Used when the user did not pick a model. Gemini resolves it from the account instead. */
  readonly defaultModel: string;
  /** Returns the raw text (JSON text when a schema was given). */
  generate(request: AIRequest, credentials: ProviderCredentials): Promise<{ text: string; model: string }>;
  listModels(apiKey: string): Promise<string[]>;
}

export type AITask =
  | 'food_recognition'
  | 'package_analysis'
  | 'label_transcription'
  | 'nutrition_parsing'
  | 'portion_estimation'
  | 'ingredient_analysis'
  | 'meal_analysis'
  | 'assistant';
