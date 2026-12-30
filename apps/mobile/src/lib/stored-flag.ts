import KVStore from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import { environmentStorageKey } from '@/lib/runtime';

/**
 * Creates a hook for a boolean that the device keeps between app starts.
 * The hook returns `[value, set]`. The value is `fallback` when no value is
 * stored or when the app cannot read the stored value. Outside React, use the
 * `get` and `set` functions of the hook.
 */
export function createStoredFlag(key: string, fallback: boolean) {
  const storageKey = environmentStorageKey(key);

  const read = () => {
    try {
      const stored = KVStore.getItemSync(storageKey);
      return stored === null ? fallback : stored === 'true';
    } catch {
      return fallback;
    }
  };

  const useStore = create<{ value: boolean; set: (value: boolean) => void }>(
    set => ({
      value: read(),
      set: value => {
        set({ value });
        try {
          KVStore.setItemSync(storageKey, String(value));
        } catch {}
      },
    })
  );

  const useStoredFlag = () =>
    [useStore(state => state.value), useStore(state => state.set)] as const;

  return Object.assign(useStoredFlag, {
    get: () => useStore.getState().value,
    set: (value: boolean) => useStore.getState().set(value),
  });
}
