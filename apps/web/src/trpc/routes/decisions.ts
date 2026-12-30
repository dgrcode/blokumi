import {
  propagateAttributes,
  startActiveObservation,
  type LangfuseGeneration,
} from '@langfuse/tracing';
import { TRPCError } from '@trpc/server';
import {
  sameProductRequestSchema,
  sameProductResponseSchema,
} from '@workspace/shared/schemas/decisions';
import { DecisionError } from '@/lib/decisions/openrouter';
import { decideSameProduct } from '@/lib/decisions/same-product';
import env from '@/env';
import { proProcedure, router } from '../server';

/** The longest wait for one decision, in milliseconds. */
const decisionTimeoutMs = 8000;

function failureMessage(cause: unknown) {
  if (cause instanceof DecisionError) {
    return `${cause.status ?? 'no status'}: ${cause.message}`;
  }
  return cause instanceof Error ? cause.message : 'unknown error';
}

export const decisionsRouter = router({
  /**
   * Says if a product that a lookup found is the same food as the saved
   * product. It always uses the server's OpenRouter key. With
   * `shareMeals`, each call is one Langfuse generation, also when it fails.
   */
  sameProduct: proProcedure
    .input(sameProductRequestSchema)
    .output(sameProductResponseSchema)
    .mutation(async ({ ctx, input }) => {
      const model = env.DECISION_MODEL;

      const decide = async (generation?: LangfuseGeneration) => {
        generation?.update({
          input: { saved: input.saved, found: input.found },
          model,
        });
        try {
          const decision = await decideSameProduct({
            request: input,
            model,
            apiKey: env.OPENROUTER_API_KEY,
            signal: AbortSignal.timeout(decisionTimeoutMs),
          });
          generation?.update({
            output: {
              same: decision.same,
              probability: decision.probability,
              threshold: decision.threshold,
            },
            ...(decision.inputTokens === null
              ? {}
              : { usageDetails: { input: decision.inputTokens } }),
            ...(decision.costUsd === null
              ? {}
              : { costDetails: { total: decision.costUsd } }),
          });
          return { same: decision.same };
        } catch (cause) {
          generation?.update({
            level: 'ERROR',
            statusMessage: failureMessage(cause),
          });
          throw new TRPCError({
            code: 'BAD_GATEWAY',
            message: 'The decision model could not answer.',
            cause,
          });
        }
      };

      if (!input.shareMeals) return await decide();

      return await startActiveObservation(
        'decide-same-product',
        generation =>
          propagateAttributes(
            { userId: ctx.user.id, tags: ['decision'], metadata: { model } },
            () => decide(generation)
          ),
        { asType: 'generation' }
      );
    }),
});
