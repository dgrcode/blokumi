import 'server-only';
import { headers } from 'next/headers';
import { initTRPC, TRPCError } from '@trpc/server';
import { and, eq } from 'drizzle-orm';
import { canUseProFeatures } from '@workspace/shared/capabilities';
import { userPlanSchema } from '@workspace/shared/schemas/user-plan';
import { db } from '@/db';
import { sessions, users } from '@/db/schemas/auth';
import { auth } from '../lib/auth';

/**
 * The header that carries the caller's own model provider key.
 *
 * The key is never stored. It arrives on the request, is used for that one
 * provider call, and is dropped. It travels in a header rather than in a
 * procedure input so that it stays out of the request bodies the parse log
 * records.
 */
export const modelApiKeyHeader = 'x-parse-model-key';

export const createContext = async () => {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({
    headers: requestHeaders,
  });

  return {
    user: session?.user,
    session: session?.session,
    modelApiKey: requestHeaders.get(modelApiKeyHeader) || undefined,
  };
};

export type Context = Awaited<ReturnType<typeof createContext>>;

const t = initTRPC.context<Context>().create({
  errorFormatter: ({ shape, error }) => {
    if (error.cause) {
      console.error('[tRPC error]', error.cause);
    }

    return shape;
  },
});

export const router = t.router;
export const publicProcedure = t.procedure;

/**
 * Re-validates the caller against the database, bypassing the session cookie
 * entirely, and returns their authoritative role and plan.
 *
 * Deliberately not `auth.api.getSession({ disableCookieCache: true })`: this is
 * the same check, is one query rather than the library's several, and can be
 * exercised in tests with real rows instead of a signed cookie.
 */
async function readAuthoritativeGrants(ctx: Context) {
  const token = ctx.session?.token;
  if (!ctx.user || !token) return null;

  const [row] = await db
    .select({
      role: users.role,
      plan: users.plan,
      expiresAt: sessions.expiresAt,
    })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(and(eq(sessions.token, token), eq(sessions.userId, ctx.user.id)))
    .limit(1);

  if (!row || row.expiresAt.getTime() <= Date.now()) return null;

  return {
    role: row.role,
    plan: userPlanSchema.catch('free').parse(row.plan),
  };
}

export const protectedProcedure = publicProcedure.use(async opts => {
  const { ctx } = opts;
  if (!ctx.user) {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }

  return opts.next({
    ctx: {
      user: ctx.user,
    },
  });
});

/**
 * Gates pro-only features: any admin, or any plan carrying
 * `canUseProFeatures`. Role and plan are read from the database, not the
 * cached session — see `readAuthoritativeGrants`.
 */
export const proProcedure = publicProcedure.use(async opts => {
  const { user } = opts.ctx;
  if (!user) {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }

  const grants = await readAuthoritativeGrants(opts.ctx);
  if (!grants) {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }
  if (!canUseProFeatures(grants)) {
    throw new TRPCError({
      code: 'FORBIDDEN',
      message: 'This feature requires a paid plan',
    });
  }

  return opts.next({ ctx: { ...opts.ctx, user } });
});

/**
 * Role is read from the database, not the cached session, and the session row
 * itself is re-validated — see `readAuthoritativeGrants`. A demoted admin or a
 * revoked session loses access on the next request rather than up to
 * `session.cookieCache.maxAge` later.
 */
export const adminProcedure = publicProcedure.use(async opts => {
  const { user } = opts.ctx;
  if (!user) {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }

  const grants = await readAuthoritativeGrants(opts.ctx);
  if (grants?.role !== 'admin') {
    throw new TRPCError({ code: 'UNAUTHORIZED' });
  }

  return opts.next({
    ctx: {
      user,
    },
  });
});
