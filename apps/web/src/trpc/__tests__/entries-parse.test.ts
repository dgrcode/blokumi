import { TRPCError } from '@trpc/server';
import { eq } from 'drizzle-orm';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import type { ParseRequest } from '@workspace/shared/types/parse';
import { ModelProviderError } from '@/lib/parse/providers';
import type { Context } from '@/trpc/server';
import { testSessionCtx, testSessionRow } from './testSession';

const mocks = vi.hoisted(() => ({
  callOpenRouter: vi.fn(),
  storeParseImages: vi.fn(),
  startActiveObservation: vi.fn(),
  env: {} as Record<string, unknown>,
}));

vi.mock('@/env', async () => {
  const actual = await vi.importActual<{ default: Record<string, unknown> }>(
    '@/env'
  );
  Object.assign(mocks.env, actual.default, {
    PARSE_MODEL: 'openai/gpt-6-luna',
    OPENROUTER_API_KEY: 'server-fallback-key',
  });
  return { default: mocks.env, isBuildPhase: false };
});

vi.mock('@/lib/parse/providers', async () => {
  const actual = await vi.importActual<object>('@/lib/parse/providers');
  return { ...actual, callOpenRouter: mocks.callOpenRouter };
});

vi.mock('@langfuse/tracing', async () => {
  const actual =
    await vi.importActual<typeof import('@langfuse/tracing')>(
      '@langfuse/tracing'
    );
  mocks.startActiveObservation.mockImplementation(
    actual.startActiveObservation
  );
  return { ...actual, startActiveObservation: mocks.startActiveObservation };
});

vi.mock('@/lib/parse/image-store', () => ({
  storeParseImages: mocks.storeParseImages,
}));

const { db } = await import('@/db');
const { parseLogs, sessions, users } = await import('@/db/schemas');
const { entriesRouter } = await import('@/trpc/routes/entries');
const { promptVersion } = await import('@/lib/parse/parse');

const userId = `test-parse-${Date.now()}`;

const request: ParseRequest = {
  text: 'two slices of toast',
  candidates: [
    {
      id: 'product_bread',
      name: 'Sourdough bread',
      nutritionPer100g: {
        caloriesKcal: 260,
        proteinGrams: 9,
        carbohydrateGrams: 48,
        fatGrams: 2,
      },
    },
  ],
  localTime: { hour: 8, minute: 15 },
  shareMeals: true,
};

const goodAnswer = {
  title: 'Toast',
  summary: 'Read two slices of sourdough bread.',
  entryProducts: [
    {
      product: { kind: 'saved', productId: 'product_bread' },
      amountGrams: 60,
      confidence: 0.9,
    },
  ],
  isBestGuess: false,
};

const freeUserId = `${userId}-free`;

function contextFor(modelApiKey?: string, id = userId): Context {
  return {
    user: { id },
    session: testSessionCtx(id),
    modelApiKey,
  } as unknown as Context;
}

const call = (input = request, modelApiKey?: string) =>
  entriesRouter.createCaller(contextFor(modelApiKey)).parse(input);

beforeAll(async () => {
  await db.insert(users).values(
    [
      { id: userId, plan: 'pro' as const },
      { id: freeUserId, plan: 'free' as const },
    ].map(({ id, plan }) => ({
      id,
      name: id,
      email: `${id}@test.invalid`,
      emailVerified: true,
      plan,
    }))
  );
  await db
    .insert(sessions)
    .values([testSessionRow(userId), testSessionRow(freeUserId)]);
});

/** The single log row this user wrote. */
async function loggedRow() {
  const rows = await db
    .select()
    .from(parseLogs)
    .where(eq(parseLogs.userId, userId));
  expect(rows).toHaveLength(1);
  return rows[0]!;
}

beforeEach(() => {
  mocks.env.OPENROUTER_API_KEY = 'server-fallback-key';
  mocks.storeParseImages.mockReset();
  mocks.storeParseImages.mockResolvedValue([]);
  mocks.callOpenRouter.mockReset();
  mocks.callOpenRouter.mockImplementation(
    vi.fn(async () => ({
      json: goodAnswer,
      inputTokens: 1500,
      outputTokens: 200,
    }))
  );
});

afterEach(async () => {
  await db.delete(parseLogs).where(eq(parseLogs.userId, userId));
});

afterAll(async () => {
  await db.delete(parseLogs).where(eq(parseLogs.userId, userId));
  await db.delete(sessions).where(eq(sessions.userId, userId));
  await db.delete(sessions).where(eq(sessions.userId, freeUserId));
  await db.delete(users).where(eq(users.id, userId));
  await db.delete(users).where(eq(users.id, freeUserId));
});

describe('entries.parse', () => {
  it('forbids a user on the free plan', async () => {
    await expect(
      entriesRouter
        .createCaller(contextFor(undefined, freeUserId))
        .parse(request)
    ).rejects.toSatisfy(
      error => error instanceof TRPCError && error.code === 'FORBIDDEN',
      'expected a TRPCError with code FORBIDDEN'
    );
  });

  it('returns the resolved result and the id of its log row', async () => {
    const response = await call();

    expect(response.model).toBe('openai/gpt-6-luna');
    expect(response.promptVersion).toBe(promptVersion);
    expect(response.result.slot).toBe('breakfast');
    expect(response.parseLogId).toBe((await loggedRow()).id);
  });

  it('records the call for the eval corpus', async () => {
    await call();
    const row = await loggedRow();

    expect(row.status).toBe('ok');
    expect(row.model).toBe('openai/gpt-6-luna');
    expect(row.promptVersion).toBe(promptVersion);
    expect(row.requestText).toBe('two slices of toast');
    expect(row.candidates).toEqual(request.candidates);
    expect(row.inputTokens).toBe(1500);
    expect(row.outputTokens).toBe(200);
    expect(row.latencyMs).toBeGreaterThanOrEqual(0);
    expect(row.issues).toBeNull();
  });

  it.each([false, undefined])(
    'stores and traces no content when shareMeals is %s',
    async shareMeals => {
      mocks.startActiveObservation.mockClear();

      const response = await call({
        ...request,
        images: [{ mediaType: 'image/jpeg', base64: 'aGVsbG8=' }],
        shareMeals,
      });

      expect(response.result.slot).toBe('breakfast');
      expect(mocks.storeParseImages).not.toHaveBeenCalled();
      expect(mocks.startActiveObservation).not.toHaveBeenCalled();
      expect(mocks.callOpenRouter).toHaveBeenCalledWith(
        expect.objectContaining({ trace: false })
      );
      expect(await loggedRow()).toMatchObject({
        status: 'ok',
        inputTokens: 1500,
        requestText: null,
        imageUrls: [],
        candidates: [],
        result: null,
        issues: null,
      });
    }
  );

  it('stores no content of a failed parse that the user does not share', async () => {
    mocks.callOpenRouter.mockRejectedValue(new Error('down'));

    await expect(call({ ...request, shareMeals: false })).rejects.toThrow();

    expect(await loggedRow()).toMatchObject({
      status: 'provider_error',
      requestText: null,
      issues: null,
    });
  });

  it('returns the result when the log row cannot be written', async () => {
    const consoleError = vi
      .spyOn(console, 'error')
      .mockImplementation(() => {});
    const insert = vi.spyOn(db, 'insert').mockReturnValueOnce({
      values: () => Promise.reject(new Error('database is down')),
    } as unknown as ReturnType<typeof db.insert>);

    const response = await call();

    expect(response.result.slot).toBe('breakfast');
    expect(consoleError).toHaveBeenCalledWith(
      '[parse] the parse log was not written',
      expect.objectContaining({ reason: 'database is down' })
    );
    insert.mockRestore();
    consoleError.mockRestore();
  });

  it('never writes the caller key into the log', async () => {
    await call(request, 'caller-secret-key');
    const row = await loggedRow();

    expect(JSON.stringify(row)).not.toContain('caller-secret-key');
    expect(JSON.stringify(row)).not.toContain('server-fallback-key');
  });

  it('uses the caller key when one arrives on the request', async () => {
    const provider = vi.fn(async () => ({
      json: goodAnswer,
      inputTokens: null,
      outputTokens: null,
    }));
    mocks.callOpenRouter.mockImplementation(provider);

    await call(request, 'caller-secret-key');

    expect(provider).toHaveBeenCalledWith(
      expect.objectContaining({ apiKey: 'caller-secret-key' })
    );
  });

  it('falls back to the server key when the caller sends none', async () => {
    const provider = vi.fn(async () => ({
      json: goodAnswer,
      inputTokens: null,
      outputTokens: null,
    }));
    mocks.callOpenRouter.mockImplementation(provider);

    await call();
    await call({
      ...request,
      model: { provider: 'openai', model: 'gpt-6-luna' },
    });

    expect(provider).toHaveBeenCalledTimes(2);
    for (const nth of [1, 2]) {
      expect(provider).toHaveBeenNthCalledWith(
        nth,
        expect.objectContaining({ apiKey: 'server-fallback-key' })
      );
    }
  });

  it('runs the model that the user chose', async () => {
    const provider = vi.fn(async () => ({
      json: goodAnswer,
      inputTokens: null,
      outputTokens: null,
    }));
    mocks.callOpenRouter.mockImplementation(provider);

    await call(
      {
        ...request,
        model: { provider: 'openai', model: 'gpt-6-sol' },
      },
      'caller-gateway-key'
    );

    expect(provider).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'openai/gpt-6-sol',
        apiKey: 'caller-gateway-key',
      })
    );
    expect((await loggedRow()).model).toBe('openai/gpt-6-sol');
  });

  it('sends a free model to OpenRouter under its own id', async () => {
    await call(
      {
        ...request,
        model: {
          provider: 'free',
          model: 'nemotron-3-super-120b',
        },
      },
      'caller-gateway-key'
    );

    expect(mocks.callOpenRouter).toHaveBeenCalledWith(
      expect.objectContaining({
        model: 'nvidia/nemotron-3-super-120b-a12b:free',
      })
    );
  });

  it('refuses a model that the catalog does not offer', async () => {
    await expect(
      call({
        ...request,
        model: { provider: 'free', model: 'gpt-6-luna' },
      })
    ).rejects.toSatisfy(
      error => error instanceof TRPCError && error.code === 'BAD_REQUEST',
      'expected BAD_REQUEST'
    );
  });

  it('stores the photo urls on the row', async () => {
    mocks.storeParseImages.mockResolvedValue([
      'https://cdn.test/photo.jpg',
      'https://cdn.test/label.jpg',
    ]);

    await call({
      ...request,
      images: [
        { mediaType: 'image/jpeg', base64: 'aGVsbG8=' },
        { mediaType: 'image/jpeg', base64: 'aGVsbG8=' },
      ],
    });

    expect(await loggedRow()).toMatchObject({
      imageUrls: ['https://cdn.test/photo.jpg', 'https://cdn.test/label.jpg'],
    });
  });

  it('logs the failure and refuses when the model invents a product', async () => {
    mocks.callOpenRouter.mockImplementation(
      vi.fn(async () => ({
        json: {
          ...goodAnswer,
          entryProducts: [
            {
              product: { kind: 'saved', productId: 'product_invented' },
              amountGrams: 60,
              confidence: 0.9,
            },
          ],
        },
        inputTokens: 10,
        outputTokens: 5,
      }))
    );

    await expect(call()).rejects.toSatisfy(
      error =>
        error instanceof TRPCError && error.code === 'UNPROCESSABLE_CONTENT',
      'expected UNPROCESSABLE_CONTENT'
    );

    const row = await loggedRow();
    expect(row.status).toBe('invalid');
    expect(row.result).toBeNull();
    expect(row.issues?.[0]).toContain('product_invented');
  });

  it('logs the failure and refuses when the provider call fails', async () => {
    mocks.callOpenRouter.mockImplementation(
      vi.fn(async () => {
        throw new Error('429 Quota exceeded');
      })
    );

    await expect(call()).rejects.toSatisfy(
      error => error instanceof TRPCError && error.code === 'BAD_GATEWAY',
      'expected BAD_GATEWAY'
    );

    const row = await loggedRow();
    expect(row.status).toBe('provider_error');
    expect(row.issues?.[0]).toContain('Quota exceeded');
  });

  it('tells the user that the model is busy when the provider answers 503', async () => {
    mocks.callOpenRouter.mockImplementation(
      vi.fn(async () => {
        throw new ModelProviderError('high demand', 503);
      })
    );

    await expect(call()).rejects.toSatisfy(
      error =>
        error instanceof TRPCError &&
        error.code === 'SERVICE_UNAVAILABLE' &&
        /busy/.test(error.message),
      'expected SERVICE_UNAVAILABLE with a busy message'
    );

    const row = await loggedRow();
    expect(row.issues?.[0]).toBe('503: high demand');
  });

  it('keeps the photo even when the parse fails', async () => {
    mocks.storeParseImages.mockResolvedValue(['https://cdn.test/failed.jpg']);
    mocks.callOpenRouter.mockImplementation(
      vi.fn(async () => {
        throw new Error('down');
      })
    );

    await expect(
      call({
        ...request,
        images: [{ mediaType: 'image/jpeg', base64: 'aGVsbG8=' }],
      })
    ).rejects.toThrow();

    expect(await loggedRow()).toMatchObject({
      imageUrls: ['https://cdn.test/failed.jpg'],
      status: 'provider_error',
    });
  });

  it('rejects an unauthenticated caller', async () => {
    await expect(
      entriesRouter
        .createCaller({ user: undefined, session: undefined } as Context)
        .parse(request)
    ).rejects.toSatisfy(
      error => error instanceof TRPCError && error.code === 'UNAUTHORIZED'
    );
  });
});
