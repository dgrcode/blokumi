import { TRPCError } from '@trpc/server';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/db';
import { sessions, users } from '@/db/schemas/auth';
import { adminProcedure, router } from '@/trpc/server';
import type { Context } from '@/trpc/server';
import { testSessionCtx, testSessionRow } from './testSession';

const PREFIX = `test-admin-proc-${Date.now()}`;

const ids = {
  admin: `${PREFIX}-admin`,
  user: `${PREFIX}-user`,
  demoted: `${PREFIX}-demoted`,
  revoked: `${PREFIX}-revoked`,
  expired: `${PREFIX}-expired`,
  deleted: `${PREFIX}-deleted`,
};

const allIds = Object.values(ids);

const testRouter = router({
  ping: adminProcedure.query(() => 'ok' as const),
});

/**
 * Every context claims `admin`, whatever the user's real role is — this stands
 * in for a stale Better Auth cookie. The procedure must ignore it and re-read
 * the database, so a test passing off the session would be testing nothing.
 */
function contextFor(userId: string): Context {
  return {
    user: {
      id: userId,
      name: 'Test',
      email: `${userId}@test.invalid`,
      emailVerified: true,
      image: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      role: 'admin',
      plan: 'pro',
      banned: false,
      banReason: null,
      banExpires: null,
    },
    session: testSessionCtx(userId) as Context['session'],
  } as unknown as Context;
}

const call = (userId: string) =>
  testRouter.createCaller(contextFor(userId)).ping();

async function expectUnauthorized(userId: string) {
  await expect(call(userId)).rejects.toSatisfy(
    error => error instanceof TRPCError && error.code === 'UNAUTHORIZED',
    'expected a TRPCError with code UNAUTHORIZED'
  );
}

function userRow(id: string, role: 'user' | 'admin') {
  return {
    id,
    name: id,
    email: `${id}@test.invalid`,
    emailVerified: true,
    role,
    plan: 'free' as const,
  };
}

const HOUR = 60 * 60 * 1000;

beforeAll(async () => {
  await db
    .insert(users)
    .values([
      userRow(ids.admin, 'admin'),
      userRow(ids.user, 'user'),
      userRow(ids.demoted, 'admin'),
      userRow(ids.revoked, 'admin'),
      userRow(ids.expired, 'admin'),
    ]);

  await db
    .insert(sessions)
    .values([
      testSessionRow(ids.admin),
      testSessionRow(ids.user),
      testSessionRow(ids.demoted),
      testSessionRow(ids.revoked),
      testSessionRow(ids.expired, new Date(Date.now() - HOUR)),
    ]);
});

afterAll(async () => {
  await db.delete(sessions).where(inArray(sessions.userId, allIds));
  await db.delete(users).where(inArray(users.id, allIds));
});

describe('adminProcedure', () => {
  it('allows a real admin', async () => {
    await expect(call(ids.admin)).resolves.toBe('ok');
  });

  it('refuses a non-admin whose cookie claims admin', async () => {
    await expectUnauthorized(ids.user);
  });

  it('rejects an unauthenticated caller', async () => {
    await expect(
      testRouter
        .createCaller({ user: undefined, session: undefined } as Context)
        .ping()
    ).rejects.toSatisfy(
      error => error instanceof TRPCError && error.code === 'UNAUTHORIZED'
    );
  });

  it('rejects when the user row is gone but the cookie is still live', async () => {
    await expectUnauthorized(ids.deleted);
  });

  it('rejects an expired session', async () => {
    await expectUnauthorized(ids.expired);
  });

  it('revokes access on demotion without waiting for the cookie cache', async () => {
    await expect(call(ids.demoted)).resolves.toBe('ok');

    await db
      .update(users)
      .set({ role: 'user' })
      .where(eq(users.id, ids.demoted));

    await expectUnauthorized(ids.demoted);
  });

  it('revokes access the moment the session row is deleted', async () => {
    await expect(call(ids.revoked)).resolves.toBe('ok');

    await db.delete(sessions).where(eq(sessions.userId, ids.revoked));

    await expectUnauthorized(ids.revoked);
  });
});
