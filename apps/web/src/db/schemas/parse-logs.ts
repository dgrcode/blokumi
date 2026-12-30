import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type { ParseCandidateProduct } from '@workspace/shared/types/parse';

/**
 * What happened to one parse.
 *
 * `ok` means the model answered and the answer passed validation. `invalid`
 * means it answered and the answer failed. `provider_error` means the call
 * itself failed, so there is no result to store.
 */
const parseLogStatusValues = ['ok', 'invalid', 'provider_error'] as const;

/**
 * One row per model call of a parse. When the user shares their meals, the row
 * is part of the eval corpus: the input, the model that ran, and what came
 * back. When the user does not, `requestText`, `result` and `issues` are null,
 * and `imageUrls` and `candidates` are empty.
 *
 * The columns are an allowlist. Nothing writes the caller's model API key here,
 * and no column holds the raw request body, so a new field on the request
 * cannot reach this table by being added upstream.
 */
export const parseLogs = pgTable(
  'parse_logs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    status: text('status', { enum: parseLogStatusValues }).notNull(),
    model: text('model').notNull(),
    promptVersion: text('prompt_version').notNull(),
    /** The user's description, when the parse had one and the user shares it. */
    requestText: text('request_text'),
    /**
     * The R2 urls of the photos, in the order the user added them. Empty when
     * the parse had no photos. A photo whose upload failed has no url here.
     */
    imageUrls: text('image_urls').array().notNull().default([]),
    /**
     * The products the device offered, in the order it offered them, as the
     * model saw them. With `requestText` and `imageUrls`, they make the parse
     * replayable.
     */
    candidates: jsonb('candidates').$type<ParseCandidateProduct[]>().notNull(),
    /**
     * The model's answer, after validation. Null when `status` is not `ok`, or
     * when the user does not share their meals.
     */
    result: jsonb('result'),
    /**
     * Why validation or the call failed. Null when `status` is `ok`, or when the
     * user does not share their meals.
     */
    issues: jsonb('issues').$type<string[]>(),
    inputTokens: integer('input_tokens'),
    outputTokens: integer('output_tokens'),
    latencyMs: integer('latency_ms').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  table => [
    index('parse_logs_user_created_at_idx').on(table.userId, table.createdAt),
  ]
);
