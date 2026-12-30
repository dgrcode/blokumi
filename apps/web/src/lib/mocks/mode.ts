import env from '@/env';

/**
 * How the server treats third-party calls. `replay` answers from the saved
 * cassettes, `record` calls the real service and saves its answer, and `null`
 * means no mocks.
 */
export type MockMode = 'replay' | 'record' | null;

export const mockMode: MockMode =
  env.RUNTIME_ENV !== 'development' || !env.MOCK_SERVICES
    ? null
    : env.MOCK_SERVICES === 'record'
      ? 'record'
      : 'replay';
