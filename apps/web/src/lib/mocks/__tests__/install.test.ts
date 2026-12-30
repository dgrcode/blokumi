import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { getGlobalDispatcher, setGlobalDispatcher } from 'undici';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { UnmockedHostError } from '@workspace/shared/utils/mock-fetch';
import { mockDispatcher } from '../install';

describe('mockDispatcher', () => {
  const received: string[] = [];
  const previousDispatcher = getGlobalDispatcher();
  const previousFetch = globalThis.fetch;
  let server: Server;

  beforeAll(async () => {
    server = createServer((request, response) => {
      received.push(request.url ?? '');
      response.end('mocked');
    });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address() as AddressInfo;
    setGlobalDispatcher(
      mockDispatcher({
        backendUrl: `http://127.0.0.1:${port}`,
        allowedHosts: [],
      })
    );
  });

  afterAll(async () => {
    setGlobalDispatcher(previousDispatcher);
    globalThis.fetch = previousFetch;
    await new Promise(resolve => server.close(resolve));
  });

  it('sends a call to a mocked host to the mock route', async () => {
    const response = await fetch(
      'https://openrouter.ai/api/alpha/decisions?x=1',
      { method: 'POST', body: '{}' }
    );

    expect(await response.text()).toBe('mocked');
    expect(received.at(-1)).toBe(
      '/api/mocks/openrouter.ai/api/alpha/decisions?x=1'
    );
  });

  it('still catches the call after globalThis.fetch is replaced', async () => {
    const replaced: typeof fetch = (input, init) => previousFetch(input, init);
    globalThis.fetch = replaced;

    const response = await fetch(
      'https://search.openfoodfacts.org/search?q=oat'
    );

    expect(await response.text()).toBe('mocked');
    expect(received.at(-1)).toBe(
      '/api/mocks/search.openfoodfacts.org/search?q=oat'
    );
  });

  it('rejects a call to a host without a mock', async () => {
    await expect(fetch('https://example.org/')).rejects.toMatchObject({
      cause: expect.any(UnmockedHostError),
    });
    expect(received).not.toContain('/');
  });
});
