import { TRPCClientError } from '@trpc/client';
import { File, Paths } from 'expo-file-system';
import type { ParseRequest } from '@workspace/shared/types/parse';
import { resolveParseResult } from '@workspace/shared/utils/parse';
import { generateId } from '@/lib/id';
import { posthog } from '@/lib/posthog';
import { sharesMeals } from '@/lib/privacy-choices';
import { trpcClient, type ModelKeyContext } from '@/lib/trpc';
import { db } from '@/db';
import { modelSetupEnabled, readAiSetup } from '@/features/ai-setup/ai-setup';
import { logParsedEntry, selectParseCandidates } from './parse';
import {
  deleteUnusedPendingPhotos,
  keepParsePhoto,
  moveToPendingPhotos,
  type ParsePhoto,
} from './parse-photo';
import {
  removePendingEntry,
  updatePendingEntry,
  usePendingEntries,
  type ParsedEntry,
  type PendingEntry,
  type PendingEntryFailure,
} from './pending-entries-store';

/**
 * The time that the device waits for a parse. See `parseTimeoutMs` in
 * `apps/web/src/trpc/routes/entries.ts` for the time limit on the server.
 */
const parseTimeoutMs = 65_000;

/** Below this free space, in bytes, a failed save counts as a storage failure. */
const lowDiskSpaceBytes = 100 * 1024 * 1024;

async function parse(entry: PendingEntry): Promise<ParsedEntry> {
  const { userId, text, photos, consumedAt } = entry;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), parseTimeoutMs);
  try {
    const candidates = selectParseCandidates(db, { userId, text });
    const [setup, images] = await Promise.all([
      modelSetupEnabled ? readAiSetup(userId) : null,
      Promise.all(
        photos.map(async photo => ({
          mediaType: 'image/jpeg' as const,
          base64: await new File(photo.uri).base64(),
        }))
      ),
    ]);
    const request: ParseRequest = {
      ...(text ? { text } : {}),
      ...(images.length > 0 ? { images } : {}),
      candidates,
      localTime: {
        hour: consumedAt.getHours(),
        minute: consumedAt.getMinutes(),
      },
      ...(setup ? { model: setup.choice } : {}),
      shareMeals: sharesMeals(userId),
    };

    const context: ModelKeyContext | undefined = setup
      ? { modelKey: setup.key }
      : undefined;
    const response = await trpcClient.entries.parse.mutate(request, {
      signal: controller.signal,
      context,
    });
    const resolution = resolveParseResult(response.result, request);
    if (!resolution.ok) {
      throw new Error('The agent matched a product that it was not offered.');
    }
    return { parseLogId: response.parseLogId, result: resolution.value };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Writes each photo and returns the uris of the photos that it wrote. It
 * reports a photo that fails and leaves it out.
 */
function keepPhotos(photos: ParsePhoto[]): string[] {
  return photos.flatMap(photo => {
    try {
      return [keepParsePhoto(photo)];
    } catch (error) {
      posthog.captureException(error, { feature: 'pending_entry_photo' });
      return [];
    }
  });
}

function save(entry: PendingEntry, parsed: ParsedEntry) {
  const { photos } = entry;
  logParsedEntry(
    db,
    {
      userId: entry.userId,
      localDate: entry.localDate,
      consumedAt: entry.consumedAt,
      sourceText: entry.text || null,
      sourceImageUris: keepPhotos(photos),
      parseLogId: parsed.parseLogId,
      result: parsed.result,
    },
    generateId
  );
}

function hasLowDiskSpace(): boolean {
  try {
    return Paths.availableDiskSpace < lowDiskSpaceBytes;
  } catch {
    return false;
  }
}

function parseFailureOf(error: unknown): PendingEntryFailure {
  return error instanceof TRPCClientError && !error.data ? 'network' : 'other';
}

function saveFailure(): PendingEntryFailure {
  return hasLowDiskSpace() ? 'storage' : 'other';
}

async function run(entry: PendingEntry) {
  let parsed = entry.parsed;
  try {
    parsed ??= await parse(entry);
    updatePendingEntry(entry.id, { parsed });
    save(entry, parsed);
    posthog.capture('entry_logged', {
      method: 'parse',
      has_description: entry.text !== '',
      has_photos: entry.photos.length > 0,
    });
    discardPendingEntry(entry.id);
  } catch (error) {
    posthog.captureException(error, { feature: 'pending_entry' });
    const failure = parsed ? saveFailure() : parseFailureOf(error);
    if (!parsed) posthog.capture('parse_failed', { failure });
    updatePendingEntry(entry.id, { status: 'error', failure });
  }
}

/**
 * Sends a failed pending entry again. A pending entry with a parse result only
 * saves again.
 */
export function retryPendingEntry(id: string) {
  const entry = usePendingEntries
    .getState()
    .entries.find(item => item.id === id);
  if (!entry || entry.status !== 'error') return;
  const again: PendingEntry = {
    ...entry,
    status: 'parsing',
    failure: undefined,
  };
  updatePendingEntry(id, again);
  void run(again);
}

/**
 * Moves a photo to the folder of the pending entries. Returns the photo as it
 * was when the move fails.
 */
function keepForPendingEntry(photo: ParsePhoto): ParsePhoto {
  try {
    return moveToPendingPhotos(photo);
  } catch (error) {
    posthog.captureException(error, { feature: 'pending_entry_photo' });
    return photo;
  }
}

/**
 * Removes a pending entry, and deletes the photos that no other pending entry
 * uses.
 */
export function discardPendingEntry(id: string) {
  removePendingEntry(id);
  const { entries } = usePendingEntries.getState();
  try {
    deleteUnusedPendingPhotos(entries.flatMap(entry => entry.photos));
  } catch (error) {
    posthog.captureException(error, { feature: 'pending_entry_photo' });
  }
}

/** Starts the parse of a new pending entry in the background. */
export function createPendingEntry(input: Omit<PendingEntry, 'id' | 'status'>) {
  const entry: PendingEntry = {
    ...input,
    photos: input.photos.map(keepForPendingEntry),
    id: generateId(),
    status: 'parsing',
  };
  usePendingEntries.setState(state => ({
    entries: [...state.entries, entry],
  }));
  void run(entry);
}
