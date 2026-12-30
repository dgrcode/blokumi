/** The third-party hosts that the mock route of the web app serves. */
const mockedHosts = [
  'openrouter.ai',
  'api.resend.com',
  'world.openfoodfacts.org',
  'search.openfoodfacts.org',
] as const;

/** PostHog serves from several subdomains, for example `us.i.posthog.com`. */
export function isPostHogHost(host: string): boolean {
  return host === 'posthog.com' || host.endsWith('.posthog.com');
}

function isMockedHost(host: string): boolean {
  return (
    (mockedHosts as readonly string[]).includes(host) || isPostHogHost(host)
  );
}

export interface MockFetchOptions {
  /** The web app that serves `/api/mocks`. Its host is always allowed. */
  backendUrl: string;
  /** Other hosts that a call can reach unchanged, for example `localhost`. */
  allowedHosts: readonly string[];
}

/** A call to a host that has no mock and is not allowed. */
export class UnmockedHostError extends Error {
  constructor(url: URL) {
    super(
      `Mock mode blocks the call to ${url.host}: the host has no mock. Add a mock for it, or add it to the allowed hosts.`
    );
    this.name = 'UnmockedHostError';
  }
}

/**
 * The URL that a call goes to in mock mode. A call to an allowed host keeps
 * its URL. A call to a mocked host goes to
 * `<backendUrl>/api/mocks/<host>/<path>`. Throws `UnmockedHostError` for any
 * other host.
 */
export function mockUrlFor(url: string, options: MockFetchOptions): string {
  const target = new URL(url);
  const backend = new URL(options.backendUrl);

  if (
    target.hostname === backend.hostname ||
    options.allowedHosts.includes(target.hostname)
  ) {
    return url;
  }

  if (!isMockedHost(target.hostname)) throw new UnmockedHostError(target);

  const base = backend.href.replace(/\/$/, '');
  return `${base}/api/mocks/${target.hostname}${target.pathname}${target.search}`;
}

/**
 * Wraps `realFetch` so that every call goes through `mockUrlFor`. A call that
 * `mockUrlFor` blocks rejects with `UnmockedHostError` and sends nothing.
 */
export function createMockFetch(
  realFetch: typeof fetch,
  options: MockFetchOptions
): typeof fetch {
  return async (input, init) => {
    if (input instanceof Request) {
      const url = mockUrlFor(input.url, options);
      return realFetch(
        url === input.url ? input : new Request(url, input),
        init
      );
    }

    const url = input instanceof URL ? input.href : input;
    return realFetch(mockUrlFor(url, options), init);
  };
}
