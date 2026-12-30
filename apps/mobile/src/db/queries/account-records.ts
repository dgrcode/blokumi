import { asc, eq, getTableColumns } from 'drizzle-orm';
import {
  entries,
  entryProducts,
  nutritionTargets,
  productEvents,
  products,
} from '../schema';
import type {
  Entry,
  EntryProduct,
  NutritionTarget,
  Product,
  ProductEvent,
} from '../schema';
import type { NutritionDatabase } from './database';

/** Records of one account, without the id of the account. */
export interface AccountRecords {
  products: Omit<Product, 'userId'>[];
  productEvents: ProductEvent[];
  entries: Omit<Entry, 'userId'>[];
  entryProducts: EntryProduct[];
  nutritionTargets: Omit<NutritionTarget, 'userId'>[];
}

function withoutUserId<Row extends { userId: string }>({
  userId,
  ...row
}: Row): Omit<Row, 'userId'> {
  return row;
}

/** Reads all the records of an account, also its archived products. */
export function selectAccountRecords(
  database: NutritionDatabase,
  userId: string
): AccountRecords {
  return {
    products: database
      .select()
      .from(products)
      .where(eq(products.userId, userId))
      .orderBy(asc(products.createdAt))
      .all()
      .map(withoutUserId),
    productEvents: database
      .select(getTableColumns(productEvents))
      .from(productEvents)
      .innerJoin(products, eq(productEvents.productId, products.id))
      .where(eq(products.userId, userId))
      .orderBy(asc(productEvents.occurredAt))
      .all(),
    entries: database
      .select()
      .from(entries)
      .where(eq(entries.userId, userId))
      .orderBy(asc(entries.consumedAt))
      .all()
      .map(withoutUserId),
    entryProducts: database
      .select(getTableColumns(entryProducts))
      .from(entryProducts)
      .innerJoin(entries, eq(entryProducts.entryId, entries.id))
      .where(eq(entries.userId, userId))
      .orderBy(asc(entryProducts.sortOrder))
      .all(),
    nutritionTargets: database
      .select()
      .from(nutritionTargets)
      .where(eq(nutritionTargets.userId, userId))
      .orderBy(asc(nutritionTargets.effectiveFrom))
      .all()
      .map(withoutUserId),
  };
}

/**
 * The part of `records` that the database does not have. A product and its
 * events are one unit, and an entry and its entry products are one unit: when
 * the database has the product or the entry, the result has no part of the
 * unit. The targets of the account with the same start date count as the same
 * targets.
 */
export function selectMissingRecords(
  database: NutritionDatabase,
  userId: string,
  records: AccountRecords
): AccountRecords {
  const productIds = new Set(
    database
      .select({ id: products.id })
      .from(products)
      .all()
      .map(row => row.id)
  );
  const entryIds = new Set(
    database
      .select({ id: entries.id })
      .from(entries)
      .all()
      .map(row => row.id)
  );
  const targets = database.select().from(nutritionTargets).all();
  const targetIds = new Set(targets.map(row => row.id));
  const targetStarts = new Set(
    targets
      .filter(row => row.userId === userId)
      .map(row => row.effectiveFrom.getTime())
  );

  return {
    products: records.products.filter(row => !productIds.has(row.id)),
    productEvents: records.productEvents.filter(
      row => !productIds.has(row.productId)
    ),
    entries: records.entries.filter(row => !entryIds.has(row.id)),
    entryProducts: records.entryProducts.filter(
      row => !entryIds.has(row.entryId)
    ),
    nutritionTargets: records.nutritionTargets.filter(
      row =>
        !targetIds.has(row.id) && !targetStarts.has(row.effectiveFrom.getTime())
    ),
  };
}

/** Inserts all the records for an account. Inserts none when one of them fails. */
export function insertAccountRecords(
  database: NutritionDatabase,
  userId: string,
  records: AccountRecords
) {
  database.transaction(tx => {
    for (const row of records.products) {
      tx.insert(products)
        .values({ ...row, userId })
        .run();
    }
    for (const row of records.productEvents) {
      tx.insert(productEvents).values(row).run();
    }
    for (const row of records.entries) {
      tx.insert(entries)
        .values({ ...row, userId })
        .run();
    }
    for (const row of records.entryProducts) {
      tx.insert(entryProducts).values(row).run();
    }
    for (const row of records.nutritionTargets) {
      tx.insert(nutritionTargets)
        .values({ ...row, userId })
        .run();
    }
  });
}
