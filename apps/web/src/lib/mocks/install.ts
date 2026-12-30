import { Agent, setGlobalDispatcher, type Dispatcher } from 'undici';
import {
  mockUrlFor,
  type MockFetchOptions,
} from '@workspace/shared/utils/mock-fetch';
import env from '@/env';

/**
 * A dispatcher that sends each request through `mockUrlFor`. A request to a
 * blocked host throws `UnmockedHostError` and sends nothing.
 */
export function mockDispatcher(options: MockFetchOptions): Dispatcher {
  return new Agent().compose(dispatch => (request, handler) => {
    const url = new URL(request.path, request.origin);
    const target = new URL(mockUrlFor(url.href, options));
    if (target.href === url.href) return dispatch(request, handler);

    return dispatch(
      {
        ...request,
        origin: target.origin,
        path: `${target.pathname}${target.search}`,
      },
      handler
    );
  });
}

/**
 * Sends the third-party calls of the server to its own `/api/mocks` route.
 * It replaces the undici global dispatcher, which Node's `fetch` uses for
 * every request.
 */
export function installMockDispatcher() {
  setGlobalDispatcher(
    mockDispatcher({
      backendUrl: env.NEXT_PUBLIC_BASE_URL,
      allowedHosts: ['localhost', '127.0.0.1', '[::1]'],
    })
  );
}
