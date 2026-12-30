import { and, desc, eq, inArray, isNotNull } from 'drizzle-orm';
import type { Slot } from '@workspace/shared/types/nutrition';
import { entries, entryProducts, products } from '../schema';
import type { NutritionDatabase } from './database';

export type AgentActivity =
  | {
      kind: 'entry';
      at: Date;
      entryProductCount: number;
      slot: Slot;
      title: string;
    }
  | {
      kind: 'product-created';
      at: Date;
      productName: string;
      needsVerification: boolean;
    }
  | { kind: 'product-verified'; at: Date; productName: string };

/**
 * Recent actions by agents and the user's verifications of agent products,
 * newest first.
 */
export function recentAgentActivity(
  database: NutritionDatabase,
  input: { userId: string; limit: number }
): AgentActivity[] {
  const entryRows = database
    .select()
    .from(entries)
    .where(and(eq(entries.userId, input.userId), eq(entries.method, 'parse')))
    .orderBy(desc(entries.consumedAt))
    .limit(input.limit)
    .all();
  const entryProductRows =
    entryRows.length === 0
      ? []
      : database
          .select()
          .from(entryProducts)
          .where(
            inArray(
              entryProducts.entryId,
              entryRows.map(row => row.id)
            )
          )
          .all();
  const productRows = database
    .select()
    .from(products)
    .where(and(eq(products.userId, input.userId), eq(products.method, 'parse')))
    .orderBy(desc(products.createdAt))
    .limit(input.limit)
    .all();
  const verifiedRows = database
    .select()
    .from(products)
    .where(
      and(
        eq(products.userId, input.userId),
        eq(products.method, 'parse'),
        isNotNull(products.labelConfirmedAt)
      )
    )
    .orderBy(desc(products.labelConfirmedAt))
    .limit(input.limit)
    .all();

  const activity: AgentActivity[] = [
    ...entryRows.map(row => ({
      kind: 'entry' as const,
      at: row.consumedAt,
      entryProductCount: entryProductRows.filter(
        entryProduct => entryProduct.entryId === row.id
      ).length,
      slot: row.slot,
      title: row.title,
    })),
    ...productRows.map(product => ({
      kind: 'product-created' as const,
      at: product.createdAt,
      productName: product.name,
      needsVerification: !product.labelConfirmedAt,
    })),
    ...verifiedRows.map(product => ({
      kind: 'product-verified' as const,
      at: product.labelConfirmedAt!,
      productName: product.name,
    })),
  ];
  return activity
    .sort((left, right) => right.at.getTime() - left.at.getTime())
    .slice(0, input.limit);
}
