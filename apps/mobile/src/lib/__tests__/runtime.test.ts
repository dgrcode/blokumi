import {
  environmentStorageKey,
  getBackendBaseUrl,
  nativeRuntimeEnv,
  sqliteDatabaseName,
} from '@/lib/runtime';

// The expo-application mock reports the development bundle id.
describe('runtime', () => {
  it('resolves the environment from the native app id, not an env var', () => {
    expect(nativeRuntimeEnv).toBe('development');
  });

  it('falls back to the Metro host for the development backend', () => {
    expect(getBackendBaseUrl()).toBe('http://localhost:3000');
  });

  it('namespaces storage per environment so builds cannot collide', () => {
    expect(environmentStorageKey('session:cache')).toBe(
      'blokumi.development.session.cache'
    );
    expect(sqliteDatabaseName).toBe('blokumi.development.db');
  });

  it('keeps every storage key to the characters the OS keychain allows', () => {
    for (const key of ['model:key', 'session:cache', 'a b/c@d']) {
      expect(environmentStorageKey(key)).toMatch(/^[A-Za-z0-9._-]+$/);
    }
  });

  it('keeps distinct inputs distinct after the characters are replaced', () => {
    expect(environmentStorageKey('model:key')).not.toBe(
      environmentStorageKey('model:provider')
    );
  });
});
