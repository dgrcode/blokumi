import { TRPCError } from '@trpc/server';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/db';
import { sessions, users } from '@/db/schemas/auth';
import { proProcedure, router } from '@/trpc/server';
import type { Context } from '@/trpc/server';
import { testSessionCtx, testSessionRow } from './testSession';

const PREFIX = `test-pro-proc-${Date.now()}`;

const ids = {
  pro: `${PREFIX}-pro`,
  free: `${PREFIX}-free`,
  adminOnFree: `${PREFIX}-admin-free`,
  downgraded: `${PREFIX}-downgraded`,
};

const allIds = Object.values(ids);

const testRouter = router({
  ping: proProcedure.query(() => 'ok' as const),
});

/** Claims pro regardless of the stored plan, standing in for a stale cookie. */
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

function userRow(id: string, role: 'user' | 'admin', plan: 'free' | 'pro') {
  return {
    id,
    name: id,
    email: `${id}@test.invalid`,
    emailVerified: true,
    role,
    plan,
  };
}

beforeAll(async () => {
  await db
    .insert(users)
    .values([
      userRow(ids.pro, 'user', 'pro'),
      userRow(ids.free, 'user', 'free'),
      userRow(ids.adminOnFree, 'admin', 'free'),
      userRow(ids.downgraded, 'user', 'pro'),
    ]);

  await db.insert(sessions).values(allIds.map(id => testSessionRow(id)));
});

afterAll(async () => {
  await db.delete(sessions).where(inArray(sessions.userId, allIds));
  await db.delete(users).where(inArray(users.id, allIds));
});

describe('proProcedure', () => {
  it('allows a pro user', async () => {
    await expect(call(ids.pro)).resolves.toBe('ok');
  });

  it('forbids a free user whose cookie claims pro', async () => {
    await expect(call(ids.free)).rejects.toSatisfy(
      error => error instanceof TRPCError && error.code === 'FORBIDDEN',
      'expected a TRPCError with code FORBIDDEN'
    );
  });

  it('allows an admin on the free plan', async () => {
    await expect(call(ids.adminOnFree)).resolves.toBe('ok');
  });

  it('revokes access on downgrade without waiting for the cookie cache', async () => {
    await expect(call(ids.downgraded)).resolves.toBe('ok');

    await db
      .update(users)
      .set({ plan: 'free' })
      .where(eq(users.id, ids.downgraded));

    await expect(call(ids.downgraded)).rejects.toBeInstanceOf(TRPCError);
  });
});
