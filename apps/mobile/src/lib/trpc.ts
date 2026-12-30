import { httpBatchLink, httpLink, splitLink } from '@trpc/client';
import { createTRPCReact } from '@trpc/react-query';
import type { AppRouter } from '@workspace/web/src/trpc';
import { getBackendBaseUrl } from '@/lib/runtime';
import { authClient } from './auth';
import { sessionCheckLink } from './session-check-link';

export const trpc = createTRPCReact<AppRouter>();

/** The header the backend reads the caller's own model key from. */
const modelApiKeyHeader = 'x-parse-model-key';

const url = `${getBackendBaseUrl()}/api/trpc`;

/**
 * The operation context of a request that sends the caller's own model key.
 * The request goes on its own link with the key in a header.
 */
export interface ModelKeyContext extends Record<string, unknown> {
  modelKey: string;
}

function modelKeyOf(context: Record<string, unknown>): string | undefined {
  return typeof context.modelKey === 'string' ? context.modelKey : undefined;
}

const authHeaders = async () => {
  const cookie = await authClient.getCookie();
  return { cookie: cookie || '' };
};

export const trpcClient = trpc.createClient({
  links: [
    // better-auth reads the session from the server again on this signal. It
    // does not sign out, so a valid session stays.
    sessionCheckLink(() => authClient.$store.notify('$sessionSignal')),
    splitLink({
      // The model key rides on its own unbatched request. `httpBatchLink`
      // computes headers once per HTTP request, so putting the key on the
      // shared link would send it with every other read as well.
      condition: operation => modelKeyOf(operation.context) !== undefined,
      true: httpLink({
        url,
        headers: async ({ op }) => ({
          ...(await authHeaders()),
          [modelApiKeyHeader]: modelKeyOf(op.context) ?? '',
        }),
      }),
      false: httpBatchLink({ url, headers: authHeaders }),
    }),
  ],
});
