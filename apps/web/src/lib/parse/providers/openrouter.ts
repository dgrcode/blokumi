import { openInferenceMiddleware } from '@arizeai/openinference-tanstack-ai';
import { chat } from '@tanstack/ai';
import type { ChatMiddleware, ContentPart } from '@tanstack/ai';
import { createOpenRouterText } from '@tanstack/ai-openrouter';
import { z } from 'zod';
import { parseResultSchema } from '@workspace/shared/schemas/parse';
import { httpStatusOf } from './http-status';
import type { ModelProvider } from './types';
import { ModelProviderError } from './types';

type OpenRouterModel = Parameters<typeof createOpenRouterText>[0];

/**
 * `parseResultSchema` as plain JSON Schema. `chat` validates a Zod
 * `outputSchema` itself and throws when the answer fails, which would hide an
 * invalid answer as a provider error. A plain JSON Schema skips that step, so
 * `runParse` stays the only validation.
 */
const outputSchema = (() => {
  const { $schema: _, ...schema } = z.toJSONSchema(parseResultSchema, {
    io: 'input',
  });
  return schema;
})();

/**
 * The most completion tokens that one parse can use.
 * Without a limit, OpenRouter reserves credit for the model's full output
 * length and refuses the call when the key's credit limit is lower.
 */
const maxCompletionTokens = 8192;

/**
 * Whether a model id is an OpenRouter id: `creator/model`, with an optional
 * variant such as `:free`. OpenRouter serves models that the adapter's own
 * list does not name yet, so the list is not checked.
 */
export function isOpenRouterModel(model: string): boolean {
  return /^[a-z0-9-]+\/[a-z0-9.-]+(:[a-z]+)?$/.test(model);
}

/**
 * Calls a model through OpenRouter and returns its answer.
 *
 * It asks for JSON through `outputSchema`. OpenRouter routes the call only to
 * hosts that support every request parameter, which includes structured
 * output, and only to hosts that do not store or train on the prompt.
 *
 * Throws `ModelProviderError` for every failure. It never includes the key in
 * the message.
 */
export const callOpenRouter: ModelProvider = async request => {
  let inputTokens: number | null = null;
  let outputTokens: number | null = null;

  if (!isOpenRouterModel(request.model)) {
    throw new ModelProviderError(
      `OpenRouter does not serve model ${request.model}`
    );
  }

  const content: Array<ContentPart> = [
    { type: 'text', content: request.userPrompt },
    ...(request.images ?? []).map(
      (image): ContentPart => ({
        type: 'image',
        source: {
          type: 'data',
          value: image.base64,
          mimeType: image.mediaType,
        },
      })
    ),
  ];

  const middleware: ChatMiddleware[] = [
    {
      onUsage: (_ctx, usage) => {
        inputTokens = usage.promptTokens ?? null;
        outputTokens = usage.completionTokens ?? null;
      },
    },
  ];
  if (request.trace) {
    middleware.unshift(
      openInferenceMiddleware({ traceConfig: { hideInputImages: true } })
    );
  }

  try {
    const json: unknown = await chat({
      adapter: createOpenRouterText(
        request.model as OpenRouterModel,
        request.apiKey
      ),
      systemPrompts: [request.systemPrompt],
      messages: [{ role: 'user', content }],
      outputSchema,
      modelOptions: {
        maxCompletionTokens,
        provider: { dataCollection: 'deny', requireParameters: true },
      },
      ...(request.signal ? { abortSignal: request.signal } : {}),
      middleware,
    });

    return { json, inputTokens, outputTokens };
  } catch (cause) {
    throw new ModelProviderError(
      cause instanceof Error ? cause.message : 'OpenRouter call failed',
      httpStatusOf(cause)
    );
  }
};
