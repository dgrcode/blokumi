/**
 * Helpers that make the session rows for the tests of privileged procedures.
 * `adminProcedure` and `proProcedure` read the session from the database, so
 * a test needs a `sessions` row that has not expired. See
 * `readAuthoritativeGrants` in `../server`.
 */

const HOUR_MS = 60 * 60 * 1000;

export const testSessionToken = (userId: string) => `${userId}-token`;

/** Row to insert into `sessions`. Defaults to expiring an hour from now. */
export function testSessionRow(
  userId: string,
  expiresAt: Date = new Date(Date.now() + HOUR_MS)
) {
  return {
    id: `${userId}-session`,
    token: testSessionToken(userId),
    userId,
    expiresAt,
    updatedAt: new Date(),
  };
}

/** The `session` half of a tRPC `Context` for this user. */
export function testSessionCtx(userId: string) {
  return { token: testSessionToken(userId), userId };
}
