import type { ParseImage } from '@workspace/shared/types/parse';

interface ModelRequest {
  model: string;
  apiKey: string;
  systemPrompt: string;
  userPrompt: string;
  images?: ParseImage[];
  /** Whether the call sends its prompt and its answer to Langfuse. */
  trace: boolean;
  signal?: AbortSignal;
}

interface ModelResponse {
  /** The model's answer, already decoded from JSON but not yet validated. */
  json: unknown;
  inputTokens: number | null;
  outputTokens: number | null;
}

/** A function that sends one parse request to a model and returns its answer. */
export type ModelProvider = (request: ModelRequest) => Promise<ModelResponse>;

/**
 * A call that did not produce a usable answer: the network failed, the provider
 * returned an error status, or the body was not the JSON we asked for.
 *
 * `status` is the provider's HTTP status when there was one.
 */
export class ModelProviderError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = 'ModelProviderError';
    this.status = status;
  }
}
