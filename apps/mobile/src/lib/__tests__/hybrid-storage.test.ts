import * as SecureStore from 'expo-secure-store';
import KVStore from 'expo-sqlite/kv-store';
import { hybridStorage } from '../hybrid-storage';

const secureStore = SecureStore as typeof SecureStore & {
  __reset: () => void;
};

const cookieKey = 'app_cookie';
const sessionDataKey = 'app_session_data';

beforeEach(() => {
  secureStore.__reset();
  KVStore.clearSync();
});

describe('hybridStorage', () => {
  it('keeps only the session token cookie in SecureStore', () => {
    const cookies = {
      'better-auth.session_token': { value: 'token' },
      'better-auth.session_data': { value: 'x'.repeat(4000) },
    };

    hybridStorage.setItem(cookieKey, JSON.stringify(cookies));

    expect(JSON.parse(SecureStore.getItem(cookieKey)!)).toEqual({
      'better-auth.session_token': { value: 'token' },
    });
    expect(JSON.parse(hybridStorage.getItem(cookieKey)!)).toEqual(cookies);
  });

  it('puts the session data in the KV store', () => {
    hybridStorage.setItem(sessionDataKey, '{"user":"u"}');

    expect(SecureStore.getItem(sessionDataKey)).toBeNull();
    expect(hybridStorage.getItem(sessionDataKey)).toBe('{"user":"u"}');
  });

  it('returns null for a cookie that was never written', () => {
    expect(hybridStorage.getItem(cookieKey)).toBeNull();
  });

  it('deletes both parts of the cookies', async () => {
    hybridStorage.setItem(
      cookieKey,
      JSON.stringify({
        'better-auth.session_token': { value: 'token' },
        'better-auth.session_data': { value: 'data' },
      })
    );

    await hybridStorage.deleteItem(cookieKey);

    expect(hybridStorage.getItem(cookieKey)).toBeNull();
  });

  it('keeps any other key in SecureStore', () => {
    hybridStorage.setItem('app_other', 'value');

    expect(SecureStore.getItem('app_other')).toBe('value');
    expect(hybridStorage.getItem('app_other')).toBe('value');
  });
});
