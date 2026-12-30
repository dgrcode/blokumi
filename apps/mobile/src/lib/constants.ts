import { environmentStorageKey } from '@/lib/runtime';

export const SESSION_STORAGE_KEY = environmentStorageKey('session:cache');
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // milliseconds
