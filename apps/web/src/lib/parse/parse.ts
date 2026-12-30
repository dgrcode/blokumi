import { parseResultSchema } from '@workspace/shared/schemas/parse';
import type {
  ParseRequest,
  ResolvedParseResult,
} from '@workspace/shared/types/parse';
import { resolveParseResult } from '@workspace/shared/utils/parse';
import { promptVersion, renderUserPrompt, systemPrompt } from './prompt';
import { ModelProviderError, type ModelProvider } from './providers';

interface RunParseOptions {
  request: ParseRequest;
  model: string;
  apiKey: string;
  provider: ModelProvider;
  signal?: AbortSignal;
  /** Whether the model call sends its prompt and its answer to Langfuse. */
  trace: boolean;
}

type ParseOutcome =
  | {
      status: 'ok';
      result: ResolvedParseResult;
      inputTokens: number | null;
      outputTokens: number | null;
      latencyMs: number;
    }
  | {
      status: 'invalid';
      issues: string[];
      inputTokens: number | null;
      outputTokens: number | null;
      latencyMs: number;
    }
  | {
      status: 'provider_error';
      /** The provider's HTTP status, or null when the call got no answer. */
      httpStatus: number | null;
      issues: string[];
      inputTokens: number | null;
      outputTokens: number | null;
      latencyMs: number;
    };

/** A parse that did not produce a result. */
export type ParseFailure = Exclude<ParseOutcome, { status: 'ok' }>;

function issuesFrom(error: unknown): string[] {
  if (error instanceof ModelProviderError) {
    return [error.status ? `${error.status}: ${error.message}` : error.message];
  }
  return [error instanceof Error ? error.message : 'Unknown error'];
}

/**
 * Runs one parse: renders the prompt, calls the provider, then validates the
 * answer against the contract and against the request that produced it.
 *
 * It never throws for a failed parse. Every outcome is a value, because the
 * caller records all three in the parse log.
 */
export async function runParse({
  request,
  model,
  apiKey,
  provider,
  signal,
  trace,
}: RunParseOptions): Promise<ParseOutcome> {
  const startedAt = Date.now();

  let response;
  try {
    response = await provider({
      model,
      apiKey,
      systemPrompt,
      userPrompt: renderUserPrompt(request),
      images: request.images,
      signal,
      trace,
    });
  } catch (error) {
    return {
      status: 'provider_error',
      httpStatus: error instanceof ModelProviderError ? error.status : null,
      issues: issuesFrom(error),
      inputTokens: null,
      outputTokens: null,
      latencyMs: Date.now() - startedAt,
    };
  }

  const latencyMs = Date.now() - startedAt;
  const { inputTokens, outputTokens } = response;

  const parsed = parseResultSchema.safeParse(response.json);
  if (!parsed.success) {
    return {
      status: 'invalid',
      issues: parsed.error.issues.map(
        issue => `${issue.path.join('.') || '(root)'}: ${issue.message}`
      ),
      inputTokens,
      outputTokens,
      latencyMs,
    };
  }

  const resolution = resolveParseResult(parsed.data, request);
  if (!resolution.ok) {
    return {
      status: 'invalid',
      issues: resolution.issues,
      inputTokens,
      outputTokens,
      latencyMs,
    };
  }

  return {
    status: 'ok',
    result: resolution.value,
    inputTokens,
    outputTokens,
    latencyMs,
  };
}

export { promptVersion };
