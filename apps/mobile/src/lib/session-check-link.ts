import type { TRPCLink } from '@trpc/client';
import type { AnyRouter } from '@trpc/server';
import { tap } from '@trpc/server/observable';

/**
 * A tRPC link that calls `checkSession` when a call fails with `UNAUTHORIZED`.
 * It passes each result and error on without changes.
 */
export function sessionCheckLink<TRouter extends AnyRouter>(
  checkSession: () => void
): TRPCLink<TRouter> {
  return () =>
    ({ op, next }) =>
      next(op).pipe(
        tap({
          error: error => {
            if (error.data?.code === 'UNAUTHORIZED') checkSession();
          },
        })
      );
}
