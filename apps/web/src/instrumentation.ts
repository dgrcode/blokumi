import { type Instrumentation } from 'next';
import { getPostHogServer } from '@/lib/posthog-server';
import { withoutQueryParams } from '@/lib/without-query-params';

export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;

  const { mockMode } = await import('@/lib/mocks/mode');
  if (mockMode) {
    const { installMockDispatcher } = await import('@/lib/mocks/install');
    installMockDispatcher();
    console.info(`[mocks] third-party calls go to /api/mocks (${mockMode})`);
    return;
  }

  const { startTracing } = await import('@/lib/tracing');
  startTracing();
}

export const onRequestError: Instrumentation.onRequestError = async err => {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await getPostHogServer().captureException(withoutQueryParams(err));
  }
};
