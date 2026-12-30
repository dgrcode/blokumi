/** In-memory stand-in for the synchronous key-value store of `expo-sqlite`. */
const store = new Map<string, string>();

const KVStore = {
  getItemSync: (key: string): string | null => store.get(key) ?? null,
  setItemSync: (key: string, value: string) => {
    store.set(key, value);
  },
  removeItemSync: (key: string) => {
    store.delete(key);
  },
  clearSync: () => {
    store.clear();
  },
};

export default KVStore;
