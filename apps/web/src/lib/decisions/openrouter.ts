import { httpStatusOf } from '@/lib/parse/providers/http-status';

const endpoint = 'https://openrouter.ai/api/alpha/decisions';

/** A yes/no question. Both criteria say what a yes and a no mean. */
interface NoulQuestion {
  type: 'noul';
  instructions: string;
  criteria: { true: string; false: string };
}

interface DecisionRequest {
  model: string;
  apiKey: string;
  /** The content that every question is asked about. */
  state: string | Record<string, unknown> | unknown[];
  questions: Record<string, NoulQuestion>;
  signal?: AbortSignal;
  fetchImpl?: typeof fetch;
}

/** The answer to each question, keyed as in the request. */
interface DecisionResponse {
  /** The probability of yes for each noul question, from 0 to 1. */
  nouls: Record<string, number>;
  inputTokens: number | null;
  costUsd: number | null;
}

/**
 * A decision call that did not produce a usable answer. `status` is the HTTP
 * status when there was one.
 */
export class DecisionError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null = null) {
    super(message);
    this.name = 'DecisionError';
    this.status = status;
  }
}

interface RawResponse {
  answers?: Record<string, { type?: unknown; noul?: unknown }>;
  usage?: { input_tokens?: unknown; cost?: unknown };
  error?: { code?: unknown; message?: unknown };
}

function numberOrNull(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/**
 * Asks a decision model through the OpenRouter Decisions API. Every question
 * must have an answer, or the call throws `DecisionError`. It never includes
 * the key in an error message.
 */
export async function askDecisionModel({
  model,
  apiKey,
  state,
  questions,
  signal,
  fetchImpl = fetch,
}: DecisionRequest): Promise<DecisionResponse> {
  let response: Response;
  try {
    response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        state,
        questions,
        provider: { data_collection: 'deny' },
      }),
      signal,
    });
  } catch (cause) {
    throw new DecisionError(
      cause instanceof Error ? cause.message : 'Decision call failed',
      httpStatusOf(cause)
    );
  }

  let body: RawResponse;
  try {
    body = (await response.json()) as RawResponse;
  } catch {
    throw new DecisionError(
      'The decision model answered with text that is not JSON',
      response.status
    );
  }

  if (!response.ok) {
    const message =
      typeof body.error?.message === 'string'
        ? body.error.message
        : `Decision call failed with ${response.status}`;
    throw new DecisionError(message, response.status);
  }

  const nouls: Record<string, number> = {};
  for (const key of Object.keys(questions)) {
    const value = numberOrNull(body.answers?.[key]?.noul);
    if (value === null) {
      throw new DecisionError(`The decision model did not answer ${key}`);
    }
    nouls[key] = value;
  }

  return {
    nouls,
    inputTokens: numberOrNull(body.usage?.input_tokens),
    costUsd: numberOrNull(body.usage?.cost),
  };
}
