import KVStore from 'expo-sqlite/kv-store';
import { create } from 'zustand';
import type { Slot } from '@workspace/shared/types/nutrition';
import type { ResolvedParseResult } from '@workspace/shared/types/parse';
import { posthog } from '@/lib/posthog';
import { environmentStorageKey } from '@/lib/runtime';
import type { ParsePhoto } from './parse-photo';

/**
 * Why a pending entry failed. `storage`: the save failed, and the phone was
 * almost out of storage. `network`: the server did not answer. `other`: any
 * other cause.
 */
export type PendingEntryFailure = 'storage' | 'network' | 'other';

/**
 * A description, photos or both that the parse turns into an entry in the
 * background. The device keeps the pending entries between app starts.
 */
export interface PendingEntry {
  id: string;
  userId: string;
  localDate: string;
  consumedAt: Date;
  slot: Slot;
  text: string;
  photos: ParsePhoto[];
  /**
   * The result of the parse, after the server answered. Undefined until then.
   * A retry of a pending entry with a result only saves the entry again.
   */
  parsed?: ParsedEntry;
  /** `error`: the parse or the save failed, and no entry was logged. */
  status: 'parsing' | 'error';
  /** Why the pending entry failed. Undefined while it has not failed. */
  failure?: PendingEntryFailure;
}

/** A parse result that matches the request that produced it. */
export interface ParsedEntry {
  parseLogId: string;
  result: ResolvedParseResult;
}

interface PendingEntriesState {
  entries: PendingEntry[];
}

const storageKey = environmentStorageKey('pending-entries');

/**
 * The pending entries that the device kept. A pending entry that did not fail
 * before the app stopped comes back as failed, so that the user can send it
 * again.
 */
function readStoredEntries(): PendingEntry[] {
  try {
    const stored = KVStore.getItemSync(storageKey);
    if (!stored) return [];
    return (JSON.parse(stored) as PendingEntry[]).map(entry => ({
      ...entry,
      consumedAt: new Date(entry.consumedAt),
      ...(entry.status !== 'error'
        ? { status: 'error' as const, failure: 'other' as const }
        : {}),
    }));
  } catch {
    return [];
  }
}

export const usePendingEntries = create<PendingEntriesState>(() => ({
  entries: readStoredEntries(),
}));

usePendingEntries.subscribe((state, previous) => {
  if (state.entries === previous.entries) return;
  try {
    KVStore.setItemSync(storageKey, JSON.stringify(state.entries));
  } catch (error) {
    posthog.captureException(error, { feature: 'pending_entries_store' });
  }
});

export function updatePendingEntry(id: string, patch: Partial<PendingEntry>) {
  usePendingEntries.setState(state => ({
    entries: state.entries.map(entry =>
      entry.id === id ? { ...entry, ...patch } : entry
    ),
  }));
}

export function removePendingEntry(id: string) {
  usePendingEntries.setState(state => ({
    entries: state.entries.filter(entry => entry.id !== id),
  }));
}
