import Constants from 'expo-constants';
import { createMockFetch } from '@workspace/shared/utils/mock-fetch';
import { getBackendBaseUrl, nativeRuntimeEnv } from '@/lib/runtime';
import env from '@/env';

/** True in a development build with `EXPO_PUBLIC_MOCK_SERVICES=true`. */
export const mockServicesActive =
  env.EXPO_PUBLIC_MOCK_SERVICES && nativeRuntimeEnv === 'development';

/**
 * In a development build with `EXPO_PUBLIC_MOCK_SERVICES=true`, replaces the
 * global `fetch` with one that sends third-party calls to the mock route of
 * the backend. A call to a host without a mock then fails. In any other
 * build, it does nothing.
 */
export function installMockFetch() {
  if (!mockServicesActive) return;

  const metroHost = Constants.expoConfig?.hostUri?.split(':')[0];
  globalThis.fetch = createMockFetch(globalThis.fetch, {
    backendUrl: getBackendBaseUrl(),
    allowedHosts: [
      'localhost',
      '127.0.0.1',
      '10.0.2.2',
      ...(metroHost ? [metroHost] : []),
    ],
  });
}
