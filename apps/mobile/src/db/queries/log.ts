import { and, inArray } from 'drizzle-orm';
import { isLocalDate } from '@/lib/local-date';
import { entries, entryProducts, productEvents, products } from '../schema';
import type { Entry, EntryProduct, NewEntry } from '../schema';
import type { NutritionDatabase } from './database';
import {
  entryProductNutrition,
  isActiveProductOf,
  productCreatedEvent,
  roundNutritionPer100g,
  type CreateProductInput,
} from './products';

type CreateEntryInput = Omit<NewEntry, 'createdAt' | 'updatedAt'>;

interface CreateEntryProductInput {
  id: string;
  productId: string;
  amountGrams: number;
  sortOrder?: number;
}

/** A product that an entry creates, with the id of its "created" history event. */
export interface NewProductWithEvent {
  product: CreateProductInput;
  eventId: string;
}

export interface CreatedEntry {
  entry: Entry;
  entryProducts: EntryProduct[];
}

/**
 * Inserts an entry and immutable product snapshots in one SQLite transaction.
 *
 * `newProducts` are inserted first, inside the same transaction, so an entry product
 * may reference a product that does not exist yet. A parse creates them. Each
 * one gets a "created" history event with the source text of the entry. When
 * the entry fails, the products and events roll back with it.
 */
export function createEntryWithProducts(
  database: NutritionDatabase,
  input: {
    entry: CreateEntryInput;
    entryProducts: CreateEntryProductInput[];
    newProducts?: NewProductWithEvent[];
  }
): CreatedEntry {
  if (input.entryProducts.length === 0) {
    throw new RangeError('An entry must contain at least one product');
  }
  if (!isLocalDate(input.entry.localDate)) {
    throw new RangeError('Expected a valid YYYY-MM-DD date');
  }
  for (const entryProduct of input.entryProducts) {
    if (
      !Number.isFinite(entryProduct.amountGrams) ||
      entryProduct.amountGrams <= 0
    ) {
      throw new RangeError('Every product amount must be positive');
    }
  }

  const productIds = [
    ...new Set(input.entryProducts.map(entryProduct => entryProduct.productId)),
  ];
  return database.transaction(tx => {
    const newProducts = input.newProducts ?? [];
    if (newProducts.length) {
      tx.insert(products)
        .values(
          newProducts.map(({ product }) => roundNutritionPer100g(product))
        )
        .run();
      tx.insert(productEvents)
        .values(
          newProducts.map(({ product, eventId }) =>
            productCreatedEvent(product, {
              id: eventId,
              sourceText: input.entry.sourceText,
            })
          )
        )
        .run();
    }

    const productRows = tx
      .select()
      .from(products)
      .where(
        and(
          inArray(products.id, productIds),
          isActiveProductOf(input.entry.userId)
        )
      )
      .all();
    const productsById = new Map(
      productRows.map(product => [product.id, product])
    );
    const missingProductIds = productIds.filter(id => !productsById.has(id));
    if (missingProductIds.length > 0) {
      throw new Error(
        `Products are missing or archived: ${missingProductIds.join(', ')}`
      );
    }

    const snapshots = input.entryProducts.map((entryProduct, index) => {
      const product = productsById.get(entryProduct.productId)!;
      const nutrition = entryProductNutrition(
        product,
        entryProduct.amountGrams
      );
      return {
        id: entryProduct.id,
        entryId: input.entry.id,
        productId: product.id,
        productRevision: product.revision,
        productName: product.name,
        amountGrams: entryProduct.amountGrams,
        ...nutrition,
        sortOrder: entryProduct.sortOrder ?? index,
      };
    });

    const entry = tx.insert(entries).values(input.entry).returning().get();
    const createdProducts = tx
      .insert(entryProducts)
      .values(snapshots)
      .returning()
      .all();
    return { entry, entryProducts: createdProducts };
  });
}
