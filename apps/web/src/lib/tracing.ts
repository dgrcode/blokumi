import { isDefaultExportSpan, LangfuseSpanProcessor } from '@langfuse/otel';
import { NodeSDK } from '@opentelemetry/sdk-node';
import env from '@/env';

/** The instrumentation scope of the spans that `openInferenceMiddleware` emits. */
const tanstackAiScope = '@arizeai/openinference-tanstack-ai';

/**
 * Starts sending spans to Langfuse. It does nothing when the Langfuse keys are
 * not set, and the tracing calls in the app then do nothing too.
 *
 * Only Langfuse spans and model spans are exported. Next.js emits its own
 * spans once a tracer provider exists, and those stay out of Langfuse.
 */
export function startTracing() {
  if (!env.LANGFUSE_PUBLIC_KEY || !env.LANGFUSE_SECRET_KEY) return;

  const sdk = new NodeSDK({
    spanProcessors: [
      new LangfuseSpanProcessor({
        publicKey: env.LANGFUSE_PUBLIC_KEY,
        secretKey: env.LANGFUSE_SECRET_KEY,
        baseUrl: env.LANGFUSE_BASE_URL,
        environment: env.RUNTIME_ENV,
        release: env.COMMIT_HASH,
        shouldExportSpan: ({ otelSpan }) =>
          isDefaultExportSpan(otelSpan) ||
          otelSpan.instrumentationScope.name === tanstackAiScope,
      }),
    ],
  });

  sdk.start();
}
