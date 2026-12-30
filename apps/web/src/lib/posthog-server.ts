import 'server-only';
import { PostHog } from 'posthog-node';
import env from '@/env';

let posthogInstance: PostHog | null = null;

/** Returns the PostHog client of the server. All callers share one client. */
export function getPostHogServer() {
  if (!posthogInstance) {
    posthogInstance = new PostHog(env.NEXT_PUBLIC_POSTHOG_KEY, {
      host: 'https://us.i.posthog.com',
      flushAt: 1,
      flushInterval: 0,
    });
  }

  posthogInstance.register({
    isDevelopment: env.RUNTIME_ENV !== 'production',
  });

  return posthogInstance;
}
