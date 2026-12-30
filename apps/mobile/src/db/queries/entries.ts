import { and, asc, eq } from 'drizzle-orm';
import type { Slot } from '@workspace/shared/types/nutrition';
import { entries, entryProducts, products } from '../schema';
import type { Entry, EntryProduct, Product } from '../schema';
import type { NutritionDatabase } from './database';
import { entryProductNutrition, isActiveProductOf } from './products';

/** An entry product of an entry, with the current record of the product that it uses. */
export type EntryDetailProduct = EntryProduct & { product: Product };

interface EntryDetail {
  entry: Entry;
  entryProducts: EntryDetailProduct[];
}

export function getEntryDetail(
  database: NutritionDatabase,
  input: { userId: string; id: string }
): EntryDetail | null {
  const entry = database
    .select()
    .from(entries)
    .where(and(eq(entries.id, input.id), eq(entries.userId, input.userId)))
    .get();
  if (!entry) return null;
  const productRows = database
    .select()
    .from(entryProducts)
    .innerJoin(products, eq(entryProducts.productId, products.id))
    .where(eq(entryProducts.entryId, input.id))
    .orderBy(asc(entryProducts.sortOrder), asc(entryProducts.createdAt))
    .all();
  return {
    entry,
    entryProducts: productRows.map(row => ({
      ...row.entry_products,
      product: row.products,
    })),
  };
}

/** Files an entry under another slot of the same day. */
export function moveEntryToSlot(
  database: NutritionDatabase,
  input: { userId: string; entryId: string; slot: Slot; updatedAt?: Date }
): Entry {
  const moved = database
    .update(entries)
    .set({ slot: input.slot, updatedAt: input.updatedAt ?? new Date() })
    .where(and(eq(entries.id, input.entryId), eq(entries.userId, input.userId)))
    .returning()
    .all();
  if (!moved[0]) throw new Error('The entry is no longer available');
  return moved[0];
}

/**
 * Changes entry product weights. Each snapshot scales by new grams / old grams, so
 * the entry keeps the nutrition of the product revision it was logged with.
 */
export function updateEntryProductAmounts(
  database: NutritionDatabase,
  input: {
    userId: string;
    entryId: string;
    amounts: { id: string; amountGrams: number }[];
    updatedAt?: Date;
  }
): EntryProduct[] {
  for (const amount of input.amounts) {
    if (!Number.isFinite(amount.amountGrams) || amount.amountGrams <= 0) {
      throw new RangeError('Every product amount must be positive');
    }
  }
  const updatedAt = input.updatedAt ?? new Date();

  return database.transaction(tx => {
    const rows = tx
      .select()
      .from(entryProducts)
      .innerJoin(entries, eq(entryProducts.entryId, entries.id))
      .where(
        and(eq(entries.id, input.entryId), eq(entries.userId, input.userId))
      )
      .all();
    const byId = new Map(
      rows.map(row => [row.entry_products.id, row.entry_products])
    );
    for (const amount of input.amounts) {
      const current = byId.get(amount.id);
      if (!current) {
        throw new Error('A product row does not belong to this entry');
      }
      if (current.amountGrams === amount.amountGrams) continue;
      const scale = amount.amountGrams / current.amountGrams;
      tx.update(entryProducts)
        .set({
          amountGrams: amount.amountGrams,
          caloriesKcal: current.caloriesKcal * scale,
          proteinGrams: current.proteinGrams * scale,
          carbohydrateGrams: current.carbohydrateGrams * scale,
          fatGrams: current.fatGrams * scale,
          updatedAt,
        })
        .where(eq(entryProducts.id, amount.id))
        .run();
    }
    return tx
      .select()
      .from(entryProducts)
      .where(eq(entryProducts.entryId, input.entryId))
      .orderBy(asc(entryProducts.sortOrder))
      .all();
  });
}

/** Adds an entry product of a saved product to an existing entry, snapshotting its current nutrition. */
export function addProductToEntry(
  database: NutritionDatabase,
  input: {
    userId: string;
    entryId: string;
    id: string;
    productId: string;
    amountGrams: number;
  }
): EntryProduct {
  if (!Number.isFinite(input.amountGrams) || input.amountGrams <= 0) {
    throw new RangeError('The product amount must be positive');
  }
  return database.transaction(tx => {
    const entry = tx
      .select()
      .from(entries)
      .where(
        and(eq(entries.id, input.entryId), eq(entries.userId, input.userId))
      )
      .get();
    if (!entry) throw new Error('The entry is no longer available');
    const product = tx
      .select()
      .from(products)
      .where(
        and(eq(products.id, input.productId), isActiveProductOf(input.userId))
      )
      .get();
    if (!product) throw new Error('The product is missing or archived');
    const existing = tx
      .select()
      .from(entryProducts)
      .where(eq(entryProducts.entryId, input.entryId))
      .all();
    return tx
      .insert(entryProducts)
      .values({
        id: input.id,
        entryId: input.entryId,
        productId: product.id,
        productRevision: product.revision,
        productName: product.name,
        amountGrams: input.amountGrams,
        ...entryProductNutrition(product, input.amountGrams),
        sortOrder:
          existing.reduce(
            (highest, row) => Math.max(highest, row.sortOrder),
            -1
          ) + 1,
      })
      .returning()
      .get();
  });
}

/**
 * Points an entry product of an entry at another active product of the user. The
 * entry product keeps its id and its grams, and its macros come from the new
 * product. When the entry title is the name of the old product, the title
 * becomes the name of the new product.
 */
export function replaceEntryProduct(
  database: NutritionDatabase,
  input: {
    userId: string;
    entryId: string;
    entryProductId: string;
    productId: string;
    updatedAt?: Date;
  }
): EntryProduct {
  const updatedAt = input.updatedAt ?? new Date();
  return database.transaction(tx => {
    const row = tx
      .select()
      .from(entryProducts)
      .innerJoin(entries, eq(entryProducts.entryId, entries.id))
      .where(
        and(
          eq(entryProducts.id, input.entryProductId),
          eq(entries.id, input.entryId),
          eq(entries.userId, input.userId)
        )
      )
      .get();
    if (!row) throw new Error('A product row does not belong to this entry');
    const entryProduct = row.entry_products;
    const entry = row.entries;
    const product = tx
      .select()
      .from(products)
      .where(
        and(eq(products.id, input.productId), isActiveProductOf(input.userId))
      )
      .get();
    if (!product) throw new Error('The product is missing or archived');
    if (entry.title === entryProduct.productName) {
      tx.update(entries)
        .set({ title: product.name, updatedAt })
        .where(eq(entries.id, entry.id))
        .run();
    }
    return tx
      .update(entryProducts)
      .set({
        productId: product.id,
        productRevision: product.revision,
        productName: product.name,
        ...entryProductNutrition(product, entryProduct.amountGrams),
        updatedAt,
      })
      .where(eq(entryProducts.id, entryProduct.id))
      .returning()
      .get()!;
  });
}

/**
 * Gives an entry a new title, without the spaces at the ends. Returns undefined
 * when the entry does not exist for the user.
 */
export function renameEntry(
  database: NutritionDatabase,
  input: { userId: string; id: string; title: string; updatedAt?: Date }
): Entry | undefined {
  const title = input.title.trim();
  if (!title) throw new RangeError('An entry title must not be empty');
  return database
    .update(entries)
    .set({ title, updatedAt: input.updatedAt ?? new Date() })
    .where(and(eq(entries.id, input.id), eq(entries.userId, input.userId)))
    .returning()
    .get();
}

/** Deletes an entry and its entry products. Returns false when the entry does not exist for the user. */
export function deleteEntry(
  database: NutritionDatabase,
  input: { userId: string; id: string }
): boolean {
  return database.transaction(tx => {
    const entry = tx
      .select()
      .from(entries)
      .where(and(eq(entries.id, input.id), eq(entries.userId, input.userId)))
      .get();
    if (!entry) return false;
    tx.delete(entryProducts).where(eq(entryProducts.entryId, input.id)).run();
    tx.delete(entries).where(eq(entries.id, input.id)).run();
    return true;
  });
}

/**
 * Deletes one entry product of an entry and returns it, so that
 * `restoreEntryProduct` can put it back. Returns null when the entry product is not
 * in the entry, or the entry does not exist for the user.
 */
export function removeEntryProduct(
  database: NutritionDatabase,
  input: { userId: string; entryId: string; entryProductId: string }
): EntryProduct | null {
  return database.transaction(tx => {
    const row = tx
      .select()
      .from(entryProducts)
      .innerJoin(entries, eq(entryProducts.entryId, entries.id))
      .where(
        and(
          eq(entryProducts.id, input.entryProductId),
          eq(entries.id, input.entryId),
          eq(entries.userId, input.userId)
        )
      )
      .get();
    if (!row) return null;
    tx.delete(entryProducts)
      .where(eq(entryProducts.id, input.entryProductId))
      .run();
    return row.entry_products;
  });
}

/**
 * Inserts an entry product that `removeEntryProduct` returned, with its id, nutrition
 * snapshot and position. Returns false when the entry does not exist for the
 * user.
 */
export function restoreEntryProduct(
  database: NutritionDatabase,
  input: { userId: string; entryProduct: EntryProduct }
): boolean {
  return database.transaction(tx => {
    const entry = tx
      .select()
      .from(entries)
      .where(
        and(
          eq(entries.id, input.entryProduct.entryId),
          eq(entries.userId, input.userId)
        )
      )
      .get();
    if (!entry) return false;
    tx.insert(entryProducts).values(input.entryProduct).run();
    return true;
  });
}
