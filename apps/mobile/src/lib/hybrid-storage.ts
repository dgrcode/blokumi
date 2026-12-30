import * as SecureStore from 'expo-secure-store';
import KVStore from 'expo-sqlite/kv-store';

// The @better-auth/expo client persists two values through this adapter:
//
//  - `${prefix}_session_data` — a large cache of the /get-session response.
//  - `${prefix}_cookie`       — a JSON blob of *all* auth cookies, keyed by
//                               cookie name. The expo client reads it
//                               synchronously in its fetch `init` hook, so its
//                               store must expose a synchronous getItem.
//
// SecureStore has a hard ~2048-byte limit. The cookie blob would fit if it only
// held the session token — but the server has `session.cookieCache` enabled,
// which adds a `session_data` *cookie* carrying the full signed session/user
// payload. That pushes the blob past 2048 and trips a SecureStore warning.
//
// So the cookie blob is split: the sensitive `session_token` cookie stays in
// SecureStore (the OS keychain), and the bulky remainder (the `session_data`
// cookie cache) goes to expo-sqlite's synchronous KV store, which has no size
// limit. Both backends read synchronously, so the merged result is too.
//
// The `${prefix}_session_data` value is not a credential and is far larger, so
// it goes to the KV store whole.

const SESSION_DATA_SUFFIX = '_session_data';
const COOKIE_SUFFIX = '_cookie';

// kv-store key holding the non-sensitive portion of a split cookie blob.
const cacheKey = (key: string) => `${key}.cache`;

// A cookie entry is keychain-worthy only if it carries the session token.
const isSensitiveCookie = (name: string) => name.includes('session_token');

type CookieMap = Record<string, unknown>;

const parseCookieMap = (raw: string | null): CookieMap => {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as CookieMap) : {};
  } catch {
    return {};
  }
};

const readCookie = (key: string): string | null => {
  const secure = parseCookieMap(SecureStore.getItem(key));
  const cache = parseCookieMap(KVStore.getItemSync(cacheKey(key)));
  const merged = { ...cache, ...secure };
  return Object.keys(merged).length > 0 ? JSON.stringify(merged) : null;
};

const writeCookie = (key: string, value: string): void => {
  const secure: CookieMap = {};
  const cache: CookieMap = {};
  for (const [name, entry] of Object.entries(parseCookieMap(value))) {
    (isSensitiveCookie(name) ? secure : cache)[name] = entry;
  }
  SecureStore.setItem(key, JSON.stringify(secure));
  KVStore.setItemSync(cacheKey(key), JSON.stringify(cache));
};

const deleteCookie = (key: string): Promise<void> => {
  KVStore.removeItemSync(cacheKey(key));
  return SecureStore.deleteItemAsync(key);
};

export const hybridStorage = {
  getItem(key: string): string | null {
    if (key.endsWith(SESSION_DATA_SUFFIX)) {
      return KVStore.getItemSync(key);
    }
    if (key.endsWith(COOKIE_SUFFIX)) {
      return readCookie(key);
    }
    return SecureStore.getItem(key);
  },

  setItem(key: string, value: string): void {
    if (key.endsWith(SESSION_DATA_SUFFIX)) {
      return KVStore.setItemSync(key, value);
    }
    if (key.endsWith(COOKIE_SUFFIX)) {
      return writeCookie(key, value);
    }
    return SecureStore.setItem(key, value);
  },

  deleteItem(key: string): void | Promise<void> {
    if (key.endsWith(SESSION_DATA_SUFFIX)) {
      KVStore.removeItemSync(key);
      return;
    }
    if (key.endsWith(COOKIE_SUFFIX)) {
      return deleteCookie(key);
    }
    return SecureStore.deleteItemAsync(key);
  },
};
