/**
 * In-memory stand-in for the OS keychain.
 *
 * `__reset` clears it between tests. The real module rejects keys outside
 * `[A-Za-z0-9._-]`, so this mock does too — otherwise a test would pass on a
 * key the device refuses.
 */
const store = new Map<string, string>();

function assertValidKey(key: string) {
  if (!/^[A-Za-z0-9._-]+$/.test(key)) {
    throw new Error(`Invalid key provided to SecureStore: ${key}`);
  }
}

export function __reset() {
  store.clear();
}

export function __keys() {
  return [...store.keys()];
}

export async function getItemAsync(key: string): Promise<string | null> {
  assertValidKey(key);
  return store.get(key) ?? null;
}

export async function setItemAsync(key: string, value: string): Promise<void> {
  assertValidKey(key);
  store.set(key, value);
}

export async function deleteItemAsync(key: string): Promise<void> {
  assertValidKey(key);
  store.delete(key);
}

export function getItem(key: string): string | null {
  assertValidKey(key);
  return store.get(key) ?? null;
}

export function setItem(key: string, value: string): void {
  assertValidKey(key);
  store.set(key, value);
}
