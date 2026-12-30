import { TRPCError } from '@trpc/server';
import { eq, inArray } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { db } from '@/db';
import { sessions, users } from '@/db/schemas/auth';
import { appRouter } from '@/trpc';
import type { Context } from '@/trpc/server';
import { testSessionCtx, testSessionRow } from './testSession';

const PREFIX = `test-admin-router-${Date.now()}`;
const ids = { admin: `${PREFIX}-admin`, user: `${PREFIX}-user` };
const allIds = Object.values(ids);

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

const adminCaller = (userId: string) =>
  appRouter.createCaller({
    user: { id: userId, role: 'admin' },
    session: testSessionCtx(userId),
  } as unknown as Context).admin;

const hasCode = (code: TRPCError['code']) => (error: unknown) =>
  error instanceof TRPCError && error.code === code;

async function readPlan(userId: string) {
  const [row] = await db
    .select({ plan: users.plan })
    .from(users)
    .where(eq(users.id, userId));
  return row?.plan;
}

beforeAll(async () => {
  await db
    .insert(users)
    .values([userRow(ids.admin, 'admin'), userRow(ids.user, 'user')]);
  await db
    .insert(sessions)
    .values([testSessionRow(ids.admin), testSessionRow(ids.user)]);
});

afterAll(async () => {
  await db.delete(sessions).where(inArray(sessions.userId, allIds));
  await db.delete(users).where(inArray(users.id, allIds));
});

describe('admin.users', () => {
  it('gives an admin the users with their plans', async () => {
    const rows = await adminCaller(ids.admin).users();
    expect(rows).toContainEqual(
      expect.objectContaining({ id: ids.user, role: 'user', plan: 'free' })
    );
  });

  it('refuses a non-admin', async () => {
    await expect(adminCaller(ids.user).users()).rejects.toSatisfy(
      hasCode('UNAUTHORIZED')
    );
  });
});

describe('admin.setUserPlan', () => {
  it('changes the plan of only the given user', async () => {
    await adminCaller(ids.admin).setUserPlan({
      userId: ids.user,
      plan: 'pro',
    });
    expect(await readPlan(ids.user)).toBe('pro');
    expect(await readPlan(ids.admin)).toBe('free');

    await adminCaller(ids.admin).setUserPlan({
      userId: ids.user,
      plan: 'free',
    });
    expect(await readPlan(ids.user)).toBe('free');
  });

  it('refuses a non-admin and keeps the plan', async () => {
    await expect(
      adminCaller(ids.user).setUserPlan({ userId: ids.user, plan: 'pro' })
    ).rejects.toSatisfy(hasCode('UNAUTHORIZED'));
    expect(await readPlan(ids.user)).toBe('free');
  });

  it('fails for an unknown user', async () => {
    await expect(
      adminCaller(ids.admin).setUserPlan({
        userId: `${PREFIX}-missing`,
        plan: 'pro',
      })
    ).rejects.toSatisfy(hasCode('NOT_FOUND'));
  });
});
