import { createTRPCUntypedClient, httpLink } from '@trpc/client';
import { sessionCheckLink } from '../session-check-link';

function clientAnswering(code: string, httpStatus: number) {
  const checkSession = jest.fn();
  const fetch = async () => ({
    ok: false,
    status: httpStatus,
    json: async () => ({
      error: {
        message: code,
        code: -32001,
        data: { code, httpStatus, path: 'entries.parse' },
      },
    }),
  });
  const client = createTRPCUntypedClient({
    links: [
      sessionCheckLink(checkSession),
      httpLink({ url: 'http://test.invalid/api/trpc', fetch: fetch as never }),
    ],
  });
  return { client, checkSession };
}

describe('sessionCheckLink', () => {
  it('checks the session when a call fails with UNAUTHORIZED', async () => {
    const { client, checkSession } = clientAnswering('UNAUTHORIZED', 401);

    await expect(client.mutation('entries.parse', {})).rejects.toThrow();

    expect(checkSession).toHaveBeenCalledTimes(1);
  });

  it('does not check the session for another error', async () => {
    const { client, checkSession } = clientAnswering('BAD_GATEWAY', 502);

    await expect(client.mutation('entries.parse', {})).rejects.toThrow();

    expect(checkSession).not.toHaveBeenCalled();
  });

  it('does not check the session when the server does not answer', async () => {
    const checkSession = jest.fn();
    const client = createTRPCUntypedClient({
      links: [
        sessionCheckLink(checkSession),
        httpLink({
          url: 'http://test.invalid/api/trpc',
          fetch: (async () => {
            throw new TypeError('Network request failed');
          }) as never,
        }),
      ],
    });

    await expect(client.mutation('entries.parse', {})).rejects.toThrow();

    expect(checkSession).not.toHaveBeenCalled();
  });
});
