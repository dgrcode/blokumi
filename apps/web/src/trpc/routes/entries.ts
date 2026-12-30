import {
  propagateAttributes,
  startActiveObservation,
  type LangfuseSpan,
} from '@langfuse/tracing';
import { TRPCError } from '@trpc/server';
import { nanoid } from 'nanoid';
import { parseRequestSchema } from '@workspace/shared/schemas/parse';
import type { ParseRequest } from '@workspace/shared/types/parse';
import { parseFailureError } from '@/lib/parse/failure';
import { storeParseImages } from '@/lib/parse/image-store';
import { promptVersion, runParse } from '@/lib/parse/parse';
import { callOpenRouter, modelIdOf } from '@/lib/parse/providers';
import { db } from '@/db';
import { parseLogs } from '@/db/schemas';
import env from '@/env';
import { proProcedure, router } from '../server';

/**
 * The maximum time for a parse. After this time, the model call is cancelled
 * and the parse fails with a provider error.
 */
const parseTimeoutMs = 55_000;

/** The request as the trace shows it. The photos are in `imageUrls` instead. */
function traceInputOf(request: ParseRequest) {
  const { images, ...rest } = request;
  return { ...rest, photoCount: images?.length ?? 0 };
}

/**
 * Writes one row to `parse_logs`. A failed write is reported to the server
 * console and does not fail the parse, so the caller still gets the result.
 */
async function writeParseLog(row: typeof parseLogs.$inferInsert) {
  try {
    await db.insert(parseLogs).values(row);
  } catch (cause) {
    console.error('[parse] the parse log was not written', {
      parseLogId: row.id,
      reason: cause instanceof Error ? cause.message : 'unknown error',
    });
  }
}

export const entriesRouter = router({
  /**
   * Turns a description, a photo, or both into a structured entry.
   *
   * Every call tries to write a row to `parse_logs` with `writeParseLog`,
   * including the failures. The row never holds the model key.
   *
   * Without `shareMeals`, the row has no content of the meal, the photos are
   * not stored, and nothing goes to Langfuse.
   */
  parse: proProcedure
    .input(parseRequestSchema)
    .mutation(async ({ ctx, input }) => {
      const model = input.model ? modelIdOf(input.model) : env.PARSE_MODEL;
      const apiKey = ctx.modelApiKey?.trim() || env.OPENROUTER_API_KEY;
      const parseLogId = nanoid();

      const share = input.shareMeals === true;

      const parse = async (span?: LangfuseSpan) => {
        span?.update({ input: traceInputOf(input) });

        const [outcome, imageUrls] = await Promise.all([
          runParse({
            request: input,
            model,
            apiKey,
            provider: callOpenRouter,
            signal: AbortSignal.timeout(parseTimeoutMs),
            trace: share,
          }),
          share
            ? storeParseImages({ userId: ctx.user.id, images: input.images })
            : [],
        ]);

        await writeParseLog({
          id: parseLogId,
          userId: ctx.user.id,
          status: outcome.status,
          model,
          promptVersion,
          inputTokens: outcome.inputTokens,
          outputTokens: outcome.outputTokens,
          latencyMs: outcome.latencyMs,
          ...(share
            ? {
                requestText: input.text ?? null,
                imageUrls,
                candidates: input.candidates,
                result: outcome.status === 'ok' ? outcome.result : null,
                issues: outcome.status === 'ok' ? null : outcome.issues,
              }
            : { candidates: [] }),
        });

        if (outcome.status !== 'ok') {
          span?.update({
            output: { status: outcome.status, issues: outcome.issues },
            level: 'ERROR',
            statusMessage: outcome.status,
            metadata: { imageUrls },
          });
          throw new TRPCError({
            ...parseFailureError(outcome),
            cause: outcome.issues.join('; '),
          });
        }

        span?.update({ output: outcome.result, metadata: { imageUrls } });
        return {
          parseLogId,
          model,
          promptVersion,
          result: outcome.result,
        };
      };

      if (!share) return await parse();

      return await startActiveObservation('parse', span =>
        propagateAttributes(
          {
            userId: ctx.user.id,
            tags: ['parse'],
            version: promptVersion,
            metadata: { parseLogId, model },
          },
          () => parse(span)
        )
      );
    }),
});
