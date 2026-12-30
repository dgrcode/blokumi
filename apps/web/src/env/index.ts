import { z } from 'zod';
import clientEnv from './client';

const optionalUrl = z.preprocess(
  value => (value === '' ? undefined : value),
  z.url().optional()
);

if (!process.env.IS_SERVER) {
  import('server-only');
}

const schema = z.object({
  BETTER_AUTH_SECRET: z.string(),
  DATABASE_URL: z.string(),
  RESEND_API_KEY: z.string(),
  GOOGLE_CLIENT_ID: z.string(),
  GOOGLE_CLIENT_SECRET: z.string(),
  // Optional: object storage is only needed to store the photos of parses.
  R2_ACCOUNT_ID: z.string().optional(),
  R2_ACCESS_KEY_ID: z.string().optional(),
  R2_SECRET_ACCESS_KEY: z.string().optional(),
  R2_BUCKET: z.string().optional(),
  R2_PUBLIC_URL: optionalUrl,
  // The key of the decision model, and the key of a parse when the caller
  // sends none.
  OPENROUTER_API_KEY: z.string(),
  // The OpenRouter model of a parse when the caller chose none.
  PARSE_MODEL: z.string().default('openai/gpt-6-luna'),
  // The OpenRouter decision model. It always runs on `OPENROUTER_API_KEY`.
  DECISION_MODEL: z.string().default('typesafe/jev-1.14'),
  // Optional: model calls are traced to Langfuse only when both keys are set.
  LANGFUSE_PUBLIC_KEY: z.string().optional(),
  LANGFUSE_SECRET_KEY: z.string().optional(),
  LANGFUSE_BASE_URL: optionalUrl,
  RUNTIME_ENV: z.enum(['development', 'production']),
  COMMIT_HASH: z.string().optional(),
  /**
   * Mock mode for the Maestro flows. `true` replays the saved third-party
   * answers, and `record` calls the real services and saves their answers.
   * Unset means no mocks. It has an effect only in development.
   */
  MOCK_SERVICES: z.enum(['true', 'record']).optional(),
});

/** True only while `next build` runs. The server variables are not checked then. */
export const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build';

const env = isBuildPhase
  ? ({} as z.infer<typeof schema>)
  : schema.parse(process.env);

const mergedEnv = { ...env, ...clientEnv };

export default mergedEnv;
