import { describe, expect, it, vi } from 'vitest';
import {
  createMockFetch,
  mockUrlFor,
  UnmockedHostError,
} from '../utils/mock-fetch';

const options = {
  backendUrl: 'http://192.168.1.10:3000',
  allowedHosts: ['localhost'],
};

describe('mockUrlFor', () => {
  it('sends a mocked host to the mock route with its path and query', () => {
    expect(
      mockUrlFor(
        'https://search.openfoodfacts.org/search?q=oat%20milk&page_size=20',
        options
      )
    ).toBe(
      'http://192.168.1.10:3000/api/mocks/search.openfoodfacts.org/search?q=oat%20milk&page_size=20'
    );
  });

  it('sends every PostHog subdomain to the mock route', () => {
    expect(mockUrlFor('https://us.i.posthog.com/batch/', options)).toBe(
      'http://192.168.1.10:3000/api/mocks/us.i.posthog.com/batch/'
    );
  });

  it('keeps the URL of the backend and of an allowed host', () => {
    const backendCall = 'http://192.168.1.10:3000/api/trpc/day.get';
    const localCall = 'http://localhost:8081/symbolicate';
    expect(mockUrlFor(backendCall, options)).toBe(backendCall);
    expect(mockUrlFor(localCall, options)).toBe(localCall);
  });

  it('blocks a host that has no mock', () => {
    expect(() =>
      mockUrlFor(
        'https://generativelanguage.googleapis.com/v1beta/models',
        options
      )
    ).toThrow(UnmockedHostError);
  });
});

describe('createMockFetch', () => {
  it('rewrites a string, a URL and a Request', async () => {
    const realFetch = vi.fn(async () => new Response('ok'));
    const mockFetch = createMockFetch(realFetch, options);

    await mockFetch('https://openrouter.ai/api/alpha/decisions');
    await mockFetch(new URL('https://openrouter.ai/api/alpha/decisions'));
    await mockFetch(
      new Request('https://openrouter.ai/api/alpha/decisions', {
        method: 'POST',
        body: '{"model":"m"}',
      })
    );

    const expected =
      'http://192.168.1.10:3000/api/mocks/openrouter.ai/api/alpha/decisions';
    const calls = realFetch.mock.calls as unknown as [Request | string][];
    expect(calls[0]![0]).toBe(expected);
    expect(calls[1]![0]).toBe(expected);
    const request = calls[2]![0] as Request;
    expect(request.url).toBe(expected);
    expect(request.method).toBe('POST');
    expect(await request.text()).toBe('{"model":"m"}');
  });

  it('rejects a blocked call and sends nothing', async () => {
    const realFetch = vi.fn(async () => new Response('ok'));
    const mockFetch = createMockFetch(realFetch, options);

    await expect(mockFetch('https://example.org/')).rejects.toThrow(
      UnmockedHostError
    );
    expect(realFetch).not.toHaveBeenCalled();
  });
});
