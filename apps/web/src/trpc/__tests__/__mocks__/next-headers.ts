// Stub: next/headers is used by createContext, which is never called in tests
// (we build the tRPC context manually via createCaller).
export const headers = () => new Headers();
export const cookies = () => ({ get: () => null, getAll: () => [] });
