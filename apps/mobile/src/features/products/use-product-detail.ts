import { useRef } from 'react';
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useSession } from '@/lib/auth';
import { db } from '@/db';
import {
  countProductUses,
  getProductRow,
  listOutdatedEntryProducts,
  listProductDailyGrams,
  listProductEvents,
} from '@/db/queries/products';
import { usageGridStart } from './usage-grid';

/**
 * One active product of a user, with how many entry products use it, how many an
 * update to the current revision would change, its history events, and the
 * grams logged per day since the start of the usage grid. The data is null
 * when the product does not exist or is archived, unless the query already has
 * data: then it keeps that data.
 */
function productDetailQuery(
  userId: string | undefined,
  id: string | undefined
) {
  return queryOptions({
    queryKey: ['products', 'detail', userId, id],
    enabled: Boolean(userId && id),
    queryFn: ({ client, queryKey }) => {
      if (!userId || !id) throw new Error('A product and a user are required');
      const today = new Date();
      const product = getProductRow(db, { userId, id });
      const detail = product
        ? {
            product,
            uses: countProductUses(db, { userId, productId: id }),
            outdatedCount: listOutdatedEntryProducts(db, {
              userId,
              productId: id,
            }).length,
            events: listProductEvents(db, { userId, productId: id }),
            dailyGrams: listProductDailyGrams(db, {
              userId,
              productId: id,
              fromLocalDate: usageGridStart(today),
            }),
            today,
          }
        : null;
      return detail ?? client.getQueryData<typeof detail>(queryKey) ?? null;
    },
  });
}

export function useProductDetail(id: string | undefined) {
  const session = useSession();
  const userId = session.data?.user.id;
  const query = useQuery(productDetailQuery(userId, id));
  return { session, userId, query };
}

/**
 * Returns a function that reads a product into the cache and then opens its
 * record or edit screen, so the screen opens with its data. Taps during a read
 * are ignored.
 */
export function useOpenProduct() {
  const session = useSession();
  const userId = session.data?.user.id;
  const queryClient = useQueryClient();
  const opening = useRef(false);

  return async (
    id: string,
    screen: 'detail' | 'edit' = 'detail',
    { replace = false }: { replace?: boolean } = {}
  ) => {
    if (opening.current) return;
    opening.current = true;
    try {
      await queryClient
        .fetchQuery(productDetailQuery(userId, id))
        .catch(() => {});
      const href = {
        pathname: screen === 'edit' ? '/product/[id]/edit' : '/product/[id]',
        params: { id },
      } as const;
      if (replace) router.replace(href);
      else router.push(href);
    } finally {
      opening.current = false;
    }
  };
}
