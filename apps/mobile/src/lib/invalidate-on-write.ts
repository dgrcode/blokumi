import type { QueryClient } from '@tanstack/react-query';

/** The key prefixes of the queries that read the on-device database. */
export const localDataQueryKeys = [['nutrition'], ['products']] as const;

/**
 * Invalidates every local data query after the database reports a change.
 * All the changes reported before the next timer task cause one invalidation.
 * Returns the subscription that `subscribe` returns.
 */
export function invalidateLocalDataOnWrite<Subscription>(
  queryClient: QueryClient,
  subscribe: (listener: () => void) => Subscription
): Subscription {
  let scheduled = false;
  return subscribe(() => {
    if (scheduled) return;
    scheduled = true;
    setTimeout(() => {
      scheduled = false;
      for (const queryKey of localDataQueryKeys) {
        void queryClient.invalidateQueries({ queryKey });
      }
    }, 0);
  });
}
