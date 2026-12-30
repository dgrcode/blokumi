import { createTRPCUntypedClient, httpLink } from '@trpc/client';
import { Paths } from 'expo-file-system';
import KVStore from 'expo-sqlite/kv-store';
import { resolveParseResult } from '@workspace/shared/utils/parse';
import { posthog } from '@/lib/posthog';
import { setSharesMeals } from '@/lib/privacy-choices';
import { environmentStorageKey } from '@/lib/runtime';
import { trpcClient } from '@/lib/trpc';
import { logParsedEntry, selectParseCandidates } from '../parse';
import { deleteUnusedPendingPhotos, keepParsePhoto } from '../parse-photo';
import {
  createPendingEntry,
  discardPendingEntry,
  retryPendingEntry,
} from '../pending-entries';
import {
  removePendingEntry,
  usePendingEntries,
  type PendingEntry,
} from '../pending-entries-store';

jest.mock('expo-file-system', () => ({
  Paths: { availableDiskSpace: 0 },
  File: class {
    uri: string;
    constructor(path: string) {
      this.uri = path;
    }
    async base64() {
      return `base64:${this.uri}`;
    }
  },
}));
jest.mock('@/db', () => ({ db: {} }));
jest.mock('@/lib/id', () => {
  let count = 0;
  return { generateId: () => `id-${++count}` };
});
jest.mock('@/lib/posthog', () => ({
  posthog: { capture: jest.fn(), captureException: jest.fn() },
}));
jest.mock('@/lib/trpc', () => ({
  trpcClient: { entries: { parse: { mutate: jest.fn() } } },
}));
jest.mock('@/features/ai-setup/ai-setup', () => ({
  modelSetupEnabled: false,
  readAiSetup: jest.fn(),
}));
jest.mock('@workspace/shared/utils/parse', () => ({
  resolveParseResult: jest.fn(),
}));
jest.mock('../parse', () => ({
  logParsedEntry: jest.fn(),
  selectParseCandidates: jest.fn(),
}));
jest.mock('../parse-photo', () => ({
  keepParsePhoto: jest.fn((photo: { uri: string }) => `kept:${photo.uri}`),
  moveToPendingPhotos: jest.fn((photo: { uri: string }) => ({
    ...photo,
    uri: photo.uri.replace('cache', 'pending'),
  })),
  deleteUnusedPendingPhotos: jest.fn(),
}));

const mutate = jest.mocked(trpcClient.entries.parse.mutate);
const resolve = jest.mocked(resolveParseResult);
const save = jest.mocked(logParsedEntry);
const captureException = jest.mocked(posthog.captureException);

const input = {
  userId: 'user-1',
  localDate: '2026-11-30',
  consumedAt: new Date(2026, 10, 30, 8, 30),
  slot: 'breakfast' as const,
  text: 'two eggs',
  photos: [],
};

const response = { parseLogId: 'log-1', result: { entryProducts: [] } };

async function flush() {
  for (let i = 0; i < 10; i++) await Promise.resolve();
}

/** Waits until the real tRPC client has delivered its result. */
async function settle() {
  for (let i = 0; i < 5; i++) {
    await new Promise(resolve => setImmediate(resolve));
  }
}

function pendingEntries() {
  return usePendingEntries.getState().entries;
}

function setAvailableDiskSpace(bytes: number) {
  Object.assign(Paths, { availableDiskSpace: bytes });
}

beforeEach(() => {
  jest.clearAllMocks();
  setAvailableDiskSpace(10 * 1024 ** 3);
  setSharesMeals(input.userId, false);
  usePendingEntries.setState({ entries: [] });
  jest.mocked(selectParseCandidates).mockReturnValue([]);
  save.mockReturnValue(undefined as never);
  mutate.mockResolvedValue(response as never);
  resolve.mockReturnValue({ ok: true, value: { entryProducts: [] } } as never);
});

describe('createPendingEntry', () => {
  it('sends the choice to share meals with the parse', async () => {
    createPendingEntry(input);
    await flush();
    setSharesMeals(input.userId, true);
    createPendingEntry(input);
    await flush();

    expect(mutate.mock.calls.map(([request]) => request.shareMeals)).toEqual([
      false,
      true,
    ]);
  });

  it('counts the entry without its content', async () => {
    createPendingEntry(input);
    await flush();

    expect(jest.mocked(posthog.capture).mock.calls).toEqual([
      [
        'entry_logged',
        { method: 'parse', has_description: true, has_photos: false },
      ],
    ]);
  });

  it('counts a failed parse with its cause', async () => {
    mutate.mockRejectedValue(new Error('down'));
    createPendingEntry(input);
    await flush();

    expect(jest.mocked(posthog.capture).mock.calls).toEqual([
      ['parse_failed', { failure: 'other' }],
    ]);
  });

  it('adds a pending entry that is parsing, then removes it after the entry is saved', async () => {
    createPendingEntry(input);

    expect(pendingEntries()).toHaveLength(1);
    expect(pendingEntries()[0]).toMatchObject({
      text: 'two eggs',
      status: 'parsing',
    });

    await flush();

    expect(pendingEntries()).toHaveLength(0);
    expect(save).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        userId: 'user-1',
        sourceText: 'two eggs',
        parseLogId: 'log-1',
      }),
      expect.any(Function)
    );
    expect(captureException).not.toHaveBeenCalled();
  });

  it('moves the photos to the pending photos before the parse starts', () => {
    mutate.mockReturnValue(new Promise(() => {}));
    createPendingEntry({
      ...input,
      photos: [{ uri: 'file:///cache/meal.jpg', entryPhotoBase64: '' }],
    });

    expect(pendingEntries()[0]?.photos).toEqual([
      { uri: 'file:///pending/meal.jpg', entryPhotoBase64: '' },
    ]);
  });

  it('sends the photo files and saves a photo entry', async () => {
    createPendingEntry({
      ...input,
      text: '',
      photos: [{ uri: 'file:///meal.jpg', entryPhotoBase64: '' }],
    });

    await flush();

    expect(mutate).toHaveBeenCalledWith(
      expect.objectContaining({
        images: [
          { mediaType: 'image/jpeg', base64: 'base64:file:///meal.jpg' },
        ],
      }),
      expect.anything()
    );
    expect(mutate.mock.calls[0]?.[0]).not.toHaveProperty('text');
    expect(save).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        sourceText: null,
        sourceImageUris: ['kept:file:///meal.jpg'],
      }),
      expect.any(Function)
    );
  });

  it('logs the entry without the photo when the photo cannot be kept', async () => {
    const failure = new Error('no space');
    jest.mocked(keepParsePhoto).mockImplementationOnce(() => {
      throw failure;
    });
    createPendingEntry({
      ...input,
      photos: [
        { uri: 'file:///a.jpg', entryPhotoBase64: '' },
        { uri: 'file:///b.jpg', entryPhotoBase64: '' },
      ],
    });

    await flush();

    expect(pendingEntries()).toHaveLength(0);
    expect(save).toHaveBeenCalledWith(
      {},
      expect.objectContaining({
        sourceImageUris: ['kept:file:///b.jpg'],
      }),
      expect.any(Function)
    );
    expect(captureException).toHaveBeenCalledWith(failure, {
      feature: 'pending_entry_photo',
    });
  });

  it('keeps the pending entry as an error and reports it when the server call fails', async () => {
    const failure = new Error('network down');
    mutate.mockRejectedValue(failure);

    createPendingEntry(input);
    await flush();

    expect(pendingEntries()).toHaveLength(1);
    expect(pendingEntries()[0]?.status).toBe('error');
    expect(save).not.toHaveBeenCalled();
    expect(captureException).toHaveBeenCalledTimes(1);
    expect(captureException).toHaveBeenCalledWith(failure, {
      feature: 'pending_entry',
    });
  });

  it('fails the pending entry when the agent matched a product that it was not offered', async () => {
    resolve.mockReturnValue({ ok: false, issues: ['unknown'] } as never);

    createPendingEntry(input);
    await flush();

    expect(pendingEntries()[0]?.status).toBe('error');
    expect(save).not.toHaveBeenCalled();
    expect(captureException).toHaveBeenCalledTimes(1);
  });

  it('fails the pending entry when the entry is not saved', async () => {
    save.mockImplementation(() => {
      throw new Error('disk full');
    });

    createPendingEntry(input);
    await flush();

    expect(pendingEntries()[0]?.status).toBe('error');
  });

  describe('with fake timers', () => {
    beforeEach(() => jest.useFakeTimers());
    afterEach(() => jest.useRealTimers());

    it('aborts the call and fails the pending entry after 65 seconds', async () => {
      mutate.mockImplementation(
        (_request, options) =>
          new Promise((_resolve, reject) => {
            options?.signal?.addEventListener('abort', () =>
              reject(new Error('aborted'))
            );
          })
      );

      createPendingEntry(input);
      await jest.advanceTimersByTimeAsync(64_999);
      expect(pendingEntries()[0]?.status).toBe('parsing');

      await jest.advanceTimersByTimeAsync(1);
      expect(pendingEntries()[0]?.status).toBe('error');
      expect(captureException).toHaveBeenCalledTimes(1);
    });
  });
});

/** Sends each parse through a real tRPC `httpLink` that calls `fetch`. */
function parseThrough(
  fetch: (url: unknown, init?: RequestInit) => Promise<unknown>
) {
  const client = createTRPCUntypedClient({
    links: [
      httpLink({ url: 'http://test.invalid/api/trpc', fetch: fetch as never }),
    ],
  });
  mutate.mockImplementation(
    (request, options) =>
      client.mutation('entries.parse', request, options) as never
  );
}

describe('failure', () => {
  const badGateway = async () => ({
    ok: false,
    status: 502,
    json: async () => ({
      error: {
        message: 'The agent could not answer. Try again.',
        code: -32603,
        data: { code: 'BAD_GATEWAY', httpStatus: 502, path: 'entries.parse' },
      },
    }),
  });

  it('is network when the request does not reach the server', async () => {
    parseThrough(() => {
      throw new TypeError('Network request failed');
    });

    createPendingEntry(input);
    await settle();

    expect(pendingEntries()[0]?.failure).toBe('network');
  });

  it('is other when the server answers with an error', async () => {
    parseThrough(badGateway);

    createPendingEntry(input);
    await settle();

    expect(pendingEntries()[0]?.failure).toBe('other');
    expect(save).not.toHaveBeenCalled();
  });

  it('is other when the server answers with an error and the phone is almost full', async () => {
    parseThrough(badGateway);
    setAvailableDiskSpace(10 * 1024 ** 2);

    createPendingEntry(input);
    await settle();

    expect(pendingEntries()[0]?.failure).toBe('other');
  });

  it('is network when the pending entry times out', async () => {
    jest.useFakeTimers();
    parseThrough(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            const abort = new Error('Aborted');
            abort.name = 'AbortError';
            reject(abort);
          });
        })
    );

    createPendingEntry(input);
    await jest.advanceTimersByTimeAsync(65_000);

    expect(pendingEntries()[0]?.failure).toBe('network');
    jest.useRealTimers();
  });

  it('is storage when the save fails and the phone is almost full', async () => {
    save.mockImplementation(() => {
      throw new Error('database or disk is full');
    });
    setAvailableDiskSpace(10 * 1024 ** 2);

    createPendingEntry(input);
    await flush();

    expect(pendingEntries()[0]?.failure).toBe('storage');
  });

  it('is other when the save fails with enough free space', async () => {
    save.mockImplementation(() => {
      throw new Error('Products are missing or archived');
    });

    createPendingEntry(input);
    await flush();

    expect(pendingEntries()[0]?.failure).toBe('other');
  });

  it('is cleared when the pending entry is sent again', async () => {
    save.mockImplementationOnce(() => {
      throw new Error('disk full');
    });
    createPendingEntry(input);
    await flush();
    let duringSave: PendingEntry | undefined;
    save.mockImplementation(() => {
      duringSave = pendingEntries()[0];
      return undefined as never;
    });

    retryPendingEntry(pendingEntries()[0]!.id);

    expect(duringSave).toMatchObject({ status: 'parsing', failure: undefined });
  });
});

describe('retryPendingEntry', () => {
  it('sends a failed pending entry again and removes it when it succeeds', async () => {
    mutate.mockRejectedValueOnce(new Error('network down'));
    createPendingEntry(input);
    await flush();
    const id = pendingEntries()[0]!.id;

    retryPendingEntry(id);
    expect(pendingEntries()[0]?.status).toBe('parsing');
    await flush();

    expect(mutate).toHaveBeenCalledTimes(2);
    expect(pendingEntries()).toHaveLength(0);
  });

  it('saves the kept result again without a new parse when the save failed', async () => {
    save.mockImplementationOnce(() => {
      throw new Error('disk full');
    });
    createPendingEntry(input);
    await flush();
    expect(pendingEntries()[0]?.status).toBe('error');

    retryPendingEntry(pendingEntries()[0]!.id);
    await flush();

    expect(mutate).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledTimes(2);
    expect(save.mock.calls[1]?.[1]).toMatchObject({ parseLogId: 'log-1' });
    expect(pendingEntries()).toHaveLength(0);
  });

  it('parses again when the result did not match the request', async () => {
    resolve.mockReturnValueOnce({ ok: false, issues: ['unknown'] } as never);
    createPendingEntry(input);
    await flush();

    retryPendingEntry(pendingEntries()[0]!.id);
    await flush();

    expect(mutate).toHaveBeenCalledTimes(2);
    expect(pendingEntries()).toHaveLength(0);
  });

  it('does nothing for a pending entry that is still parsing', async () => {
    jest.useFakeTimers();
    mutate.mockReturnValue(new Promise(() => {}));
    createPendingEntry(input);
    await flush();

    retryPendingEntry(pendingEntries()[0]!.id);
    await flush();

    expect(mutate).toHaveBeenCalledTimes(1);
    jest.useRealTimers();
  });

  it('does nothing for an id that does not exist', () => {
    retryPendingEntry('missing');

    expect(mutate).not.toHaveBeenCalled();
  });
});

describe('removePendingEntry', () => {
  it('removes only the pending entry with that id', async () => {
    mutate.mockRejectedValue(new Error('network down'));
    createPendingEntry(input);
    createPendingEntry({ ...input, text: 'toast' });
    await flush();

    removePendingEntry(pendingEntries()[0]!.id);

    expect(pendingEntries().map(entry => entry.text)).toEqual(['toast']);
  });
});

describe('discardPendingEntry', () => {
  it('removes the pending entry and keeps only the photos of the other pending entries', async () => {
    mutate.mockRejectedValue(new Error('network down'));
    createPendingEntry({
      ...input,
      photos: [{ uri: 'file:///a.jpg', entryPhotoBase64: '' }],
    });
    createPendingEntry({
      ...input,
      photos: [{ uri: 'file:///b.jpg', entryPhotoBase64: '' }],
    });
    await flush();

    discardPendingEntry(pendingEntries()[0]!.id);

    expect(pendingEntries()).toHaveLength(1);
    expect(deleteUnusedPendingPhotos).toHaveBeenLastCalledWith([
      { uri: 'file:///b.jpg', entryPhotoBase64: '' },
    ]);
  });

  it('deletes the photos when the entry is saved', async () => {
    createPendingEntry({
      ...input,
      photos: [{ uri: 'file:///a.jpg', entryPhotoBase64: '' }],
    });
    await flush();

    expect(deleteUnusedPendingPhotos).toHaveBeenLastCalledWith([]);
  });
});

describe('stored pending entries', () => {
  const storageKey = environmentStorageKey('pending-entries');

  it('keeps each change of the pending entries', async () => {
    mutate.mockRejectedValue(new Error('network down'));
    createPendingEntry(input);
    await flush();

    const stored = JSON.parse(KVStore.getItemSync(storageKey)!);
    expect(stored).toEqual([
      expect.objectContaining({ text: 'two eggs', status: 'error' }),
    ]);
  });

  it('loads the pending entries, and a pending entry that was parsing comes back as failed', () => {
    jest.isolateModules(() => {
      const kv = jest.requireActual<{ default: typeof KVStore }>(
        'expo-sqlite/kv-store'
      ).default;
      kv.setItemSync(
        storageKey,
        JSON.stringify([
          { ...input, id: 'a', status: 'parsing' },
          { ...input, id: 'b', status: 'error', failure: 'network' },
        ])
      );
      const store = jest.requireActual<
        typeof import('../pending-entries-store')
      >('../pending-entries-store');
      const loaded = store.usePendingEntries.getState().entries;

      expect(loaded).toMatchObject([
        { id: 'a', status: 'error', failure: 'other' },
        { id: 'b', status: 'error', failure: 'network' },
      ]);
      expect(loaded[0]?.consumedAt).toEqual(input.consumedAt);
    });
  });
});
