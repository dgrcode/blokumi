import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  sql,
} from 'drizzle-orm';
import type {
  NutritionSnapshot,
  Slot,
} from '@workspace/shared/types/nutrition';
import { scaleNutritionPer100g } from '@workspace/shared/utils/nutrition';
import { foldSearchText } from '@/lib/search-text';
import { entries, entryProducts, productEvents, products } from '../schema';
import type {
  Entry,
  EntryProduct,
  NewProduct,
  NewProductEvent,
  Product,
  ProductEvent,
} from '../schema';
import type { NutritionDatabase } from './database';

/** The SQL condition for the products of `userId` that are not archived. */
export function isActiveProductOf(userId: string) {
  return and(eq(products.userId, userId), isNull(products.archivedAt));
}

export type CreateProductInput = Omit<
  NewProduct,
  'createdAt' | 'updatedAt' | 'archivedAt'
>;

export type UpdateProductPatch = Partial<
  Pick<
    Product,
    | 'name'
    | 'brand'
    | 'barcode'
    | 'ingredients'
    | 'tags'
    | 'caloriesKcalPer100g'
    | 'proteinGramsPer100g'
    | 'carbohydrateGramsPer100g'
    | 'fatGramsPer100g'
    | 'method'
    | 'labelConfirmedAt'
  >
>;

/** The product fields that hold a nutrition value per 100 g. */
const nutritionPer100gKeys = [
  'caloriesKcalPer100g',
  'proteinGramsPer100g',
  'carbohydrateGramsPer100g',
  'fatGramsPer100g',
] as const;

type NutritionPer100gFields = Pick<
  Product,
  (typeof nutritionPer100gKeys)[number]
>;

function roundToHundredths(value: number) {
  return Math.round(value * 100) / 100;
}

/** Returns a copy of `values` with each nutrition value per 100 g rounded to 2 decimals. */
export function roundNutritionPer100g<
  T extends Partial<NutritionPer100gFields>,
>(values: T): T {
  const rounded: Partial<NutritionPer100gFields> = {};
  for (const key of nutritionPer100gKeys) {
    const value = values[key];
    if (value !== undefined) rounded[key] = roundToHundredths(value);
  }
  return { ...values, ...rounded };
}

/** Whether `patch` has a nutrition value per 100 g that differs from `product`, compared at 2 decimals. */
function changesNutrition(
  product: Product,
  patch: Partial<NutritionPer100gFields>
) {
  return nutritionPer100gKeys.some(key => {
    const value = patch[key];
    return (
      value !== undefined &&
      roundToHundredths(value) !== roundToHundredths(product[key])
    );
  });
}

/** The "created" history event of a new product. */
export function productCreatedEvent(
  product: CreateProductInput,
  input: { id: string; sourceText?: string | null }
): NewProductEvent {
  return {
    id: input.id,
    productId: product.id,
    action: 'created',
    method: product.method,
    sourceText: input.sourceText ?? null,
    revision: product.revision ?? 1,
  };
}

/**
 * Creates a product and its "created" history event in one transaction.
 *
 * With `event.verify`, the same transaction also marks the label as confirmed
 * and records a "verified" event with that method.
 */
export function createProduct(
  database: NutritionDatabase,
  input: CreateProductInput,
  event: {
    id: string;
    sourceText?: string | null;
    verify?: { eventId: string; method: ProductEvent['method'] };
  }
): Product {
  const { verify } = event;
  return database.transaction(tx => {
    const product = tx
      .insert(products)
      .values(
        roundNutritionPer100g(
          verify ? { ...input, labelConfirmedAt: new Date() } : input
        )
      )
      .returning()
      .get();
    const created: NewProductEvent = {
      ...productCreatedEvent(input, event),
      occurredAt: product.createdAt,
    };
    const events = verify
      ? [
          created,
          {
            ...created,
            id: verify.eventId,
            action: 'verified' as const,
            sourceText: null,
            method: verify.method,
          },
        ]
      : [created];
    tx.insert(productEvents).values(events).run();
    return product;
  });
}

/**
 * Applies a patch and records an "updated" history event in the same
 * transaction. The revision increases only when the patch changes a nutrition
 * value per 100 g, compared at 2 decimals. An empty patch changes nothing and
 * records no event.
 *
 * With `verify`, the same transaction also marks the label as confirmed and
 * records a "verified" event with the same method. An empty patch with
 * `verify` only verifies, as `confirmProductLabel` does.
 */
export function updateProduct(
  database: NutritionDatabase,
  input: {
    id: string;
    userId: string;
    patch: UpdateProductPatch;
    eventId: string;
    method?: ProductEvent['method'];
    verify?: { eventId: string };
    sourceText?: string | null;
    updatedAt?: Date;
  }
): Product | undefined {
  const method = input.method ?? 'manual';

  if (Object.keys(input.patch).length === 0) {
    if (input.verify) {
      return confirmProductLabel(database, {
        userId: input.userId,
        id: input.id,
        eventId: input.verify.eventId,
        method,
        confirmedAt: input.updatedAt,
      });
    }
    return database
      .select()
      .from(products)
      .where(and(eq(products.id, input.id), isActiveProductOf(input.userId)))
      .get();
  }

  const updatedAt = input.updatedAt ?? new Date();
  const patch = roundNutritionPer100g(input.patch);
  const activeProduct = and(
    eq(products.id, input.id),
    isActiveProductOf(input.userId)
  );
  return database.transaction(tx => {
    const current = tx.select().from(products).where(activeProduct).get();
    if (!current) return undefined;
    const product = tx
      .update(products)
      .set({
        ...patch,
        ...(input.verify ? { labelConfirmedAt: updatedAt } : {}),
        revision: current.revision + (changesNutrition(current, patch) ? 1 : 0),
        updatedAt,
      })
      .where(activeProduct)
      .returning()
      .get()!;
    const updated: NewProductEvent = {
      id: input.eventId,
      productId: product.id,
      action: 'updated',
      sourceText: input.sourceText ?? null,
      method,
      revision: product.revision,
      occurredAt: updatedAt,
    };
    const events = input.verify
      ? [
          updated,
          {
            ...updated,
            id: input.verify.eventId,
            action: 'verified' as const,
            sourceText: null,
          },
        ]
      : [updated];
    tx.insert(productEvents).values(events).run();
    return product;
  });
}

export function archiveProduct(
  database: NutritionDatabase,
  input: { id: string; userId: string; archivedAt?: Date }
): Product | undefined {
  const archivedAt = input.archivedAt ?? new Date();
  return database
    .update(products)
    .set({ archivedAt, updatedAt: archivedAt })
    .where(and(eq(products.id, input.id), isActiveProductOf(input.userId)))
    .returning()
    .get();
}

export function searchProducts(
  database: NutritionDatabase,
  input: { userId: string; query?: string; limit?: number }
): Product[] {
  const limit = Math.max(1, Math.min(input.limit ?? 50, 100));
  const rows = listMatchingProducts(database, input);
  return rows.slice(0, limit);
}

/** All the active products of a user that match `query`, sorted by name. */
export function listMatchingProducts(
  database: NutritionDatabase,
  input: { userId: string; query?: string }
): Product[] {
  const query = foldSearchText(input.query?.trim() ?? '');
  const rows = database
    .select()
    .from(products)
    .where(isActiveProductOf(input.userId))
    .orderBy(asc(products.name))
    .all();

  return rows.filter(product =>
    [product.name, product.brand, product.barcode, ...product.tags].some(
      value => value && foldSearchText(value).includes(query)
    )
  );
}

/** One logged entry product of a product, with the entry and the slot that hold it. */
export interface ProductUse {
  productId: string;
  entryId: string;
  /** The day and the slot of the entry. */
  localDate: string;
  slot: Slot;
  consumedAt: Date;
}

/** The entry products that a user logged at `since` or later. */
export function listProductUses(
  database: NutritionDatabase,
  input: { userId: string; since: Date }
): ProductUse[] {
  const rows = database
    .select()
    .from(entryProducts)
    .innerJoin(entries, eq(entryProducts.entryId, entries.id))
    .where(
      and(
        eq(entries.userId, input.userId),
        gte(entries.consumedAt, input.since)
      )
    )
    .all();
  return rows.map(row => ({
    productId: row.entry_products.productId,
    entryId: row.entries.id,
    localDate: row.entries.localDate,
    slot: row.entries.slot,
    consumedAt: row.entries.consumedAt,
  }));
}

/** The active products of a user that have `barcode`, except `excludeId`. */
export function listProductsWithBarcode(
  database: NutritionDatabase,
  input: { userId: string; barcode: string; excludeId?: string }
): Product[] {
  const rows = database
    .select()
    .from(products)
    .where(
      and(eq(products.barcode, input.barcode), isActiveProductOf(input.userId))
    )
    .orderBy(asc(products.name))
    .all();
  return rows.filter(row => row.id !== input.excludeId);
}

/** Reads one active product of a user. */
export function getProductRow(
  database: NutritionDatabase,
  input: { userId: string; id: string }
): Product | undefined {
  return database
    .select()
    .from(products)
    .where(and(eq(products.id, input.id), isActiveProductOf(input.userId)))
    .get();
}

/**
 * Marks a product's nutrition as checked by the user and records a "verified"
 * history event in the same transaction. The revision does not change.
 */
export function confirmProductLabel(
  database: NutritionDatabase,
  input: {
    userId: string;
    id: string;
    eventId: string;
    method?: ProductEvent['method'];
    confirmedAt?: Date;
  }
): Product | undefined {
  const confirmedAt = input.confirmedAt ?? new Date();
  return database.transaction(tx => {
    const product = tx
      .update(products)
      .set({ labelConfirmedAt: confirmedAt, updatedAt: confirmedAt })
      .where(and(eq(products.id, input.id), isActiveProductOf(input.userId)))
      .returning()
      .get();
    if (!product) return undefined;
    tx.insert(productEvents)
      .values({
        id: input.eventId,
        productId: product.id,
        action: 'verified',
        method: input.method ?? 'manual',
        revision: product.revision,
        occurredAt: confirmedAt,
      })
      .run();
    return product;
  });
}

/** The history events of a product of a user, oldest first. */
export function listProductEvents(
  database: NutritionDatabase,
  input: { userId: string; productId: string }
): ProductEvent[] {
  const rows = database
    .select()
    .from(productEvents)
    .innerJoin(products, eq(productEvents.productId, products.id))
    .where(
      and(
        eq(productEvents.productId, input.productId),
        eq(products.userId, input.userId)
      )
    )
    .orderBy(
      asc(productEvents.occurredAt),
      asc(productEvents.revision),
      asc(
        sql`case ${productEvents.action} when 'created' then 0 when 'updated' then 1 else 2 end`
      )
    )
    .all();
  return rows.map(row => row.product_events);
}

/** The grams of a product that a user logged on one local date. */
export interface ProductDailyGrams {
  localDate: string;
  grams: number;
}

/**
 * The grams of a product logged per local date, from `fromLocalDate` on,
 * oldest first. Dates without an entry product are not listed.
 */
export function listProductDailyGrams(
  database: NutritionDatabase,
  input: { userId: string; productId: string; fromLocalDate: string }
): ProductDailyGrams[] {
  const rows = database
    .select()
    .from(entryProducts)
    .innerJoin(entries, eq(entryProducts.entryId, entries.id))
    .where(
      and(
        eq(entryProducts.productId, input.productId),
        eq(entries.userId, input.userId),
        gte(entries.localDate, input.fromLocalDate)
      )
    )
    .orderBy(asc(entries.localDate))
    .all();

  const gramsByDate = new Map<string, number>();
  for (const row of rows) {
    const { localDate } = row.entries;
    gramsByDate.set(
      localDate,
      (gramsByDate.get(localDate) ?? 0) + row.entry_products.amountGrams
    );
  }
  return [...gramsByDate].map(([localDate, grams]) => ({ localDate, grams }));
}

/** How many logged entry products use a product, across all days. */
export function countProductUses(
  database: NutritionDatabase,
  input: { userId: string; productId: string }
): number {
  return database
    .select({ uses: count() })
    .from(entryProducts)
    .innerJoin(entries, eq(entryProducts.entryId, entries.id))
    .where(
      and(
        eq(entryProducts.productId, input.productId),
        eq(entries.userId, input.userId)
      )
    )
    .get()!.uses;
}

/** The amount, in grams, of an entry product of a product that the user never logged. */
export const defaultEntryProductGrams = 100;

/**
 * The median amount, in grams, of all the logged entry products of a product,
 * rounded to one decimal. Returns `defaultEntryProductGrams` when the user never
 * logged the product.
 */
export function usualEntryProductGrams(
  database: NutritionDatabase,
  input: { userId: string; productId: string }
): number {
  const amounts = database
    .select({ amountGrams: entryProducts.amountGrams })
    .from(entryProducts)
    .innerJoin(entries, eq(entryProducts.entryId, entries.id))
    .where(
      and(
        eq(entryProducts.productId, input.productId),
        eq(entries.userId, input.userId)
      )
    )
    .orderBy(asc(entryProducts.amountGrams))
    .all()
    .map(row => row.amountGrams);
  if (amounts.length === 0) return defaultEntryProductGrams;

  const middle = Math.floor(amounts.length / 2);
  const median =
    amounts.length % 2 === 1
      ? amounts[middle]
      : (amounts[middle - 1] + amounts[middle]) / 2;
  return Math.round(median * 10) / 10;
}

/**
 * A logged entry product whose snapshot comes from an older revision of its product
 * and differs from the current revision in nutrition.
 */
export interface OutdatedEntryProduct {
  entryProduct: EntryProduct;
  entry: Pick<Entry, 'id' | 'title' | 'consumedAt'>;
  localDate: string;
  /** The nutrition of the entry product at the current product revision. */
  current: NutritionSnapshot;
}

/** The nutrition of `amountGrams` of a product, as an entry product stores it. */
export function entryProductNutrition(product: Product, amountGrams: number) {
  return scaleNutritionPer100g(
    {
      caloriesKcal: product.caloriesKcalPer100g,
      proteinGrams: product.proteinGramsPer100g,
      carbohydrateGrams: product.carbohydrateGramsPer100g,
      fatGrams: product.fatGramsPer100g,
    },
    amountGrams
  );
}

/** Whether the entry product and the product have the same nutrition per 100 g, both rounded to 2 decimals. */
function snapshotMatches(entryProduct: EntryProduct, product: Product) {
  const pairs = [
    [entryProduct.caloriesKcal, product.caloriesKcalPer100g],
    [entryProduct.proteinGrams, product.proteinGramsPer100g],
    [entryProduct.carbohydrateGrams, product.carbohydrateGramsPer100g],
    [entryProduct.fatGrams, product.fatGramsPer100g],
  ] as const;
  return pairs.every(
    ([total, per100g]) =>
      roundToHundredths((total * 100) / entryProduct.amountGrams) ===
      roundToHundredths(per100g)
  );
}

/**
 * Lists the entry products of an active product that come from an older revision and
 * differ from the current revision in nutrition per 100 g, newest first. The
 * comparison rounds both values to 2 decimals.
 */
export function listOutdatedEntryProducts(
  database: NutritionDatabase,
  input: { userId: string; productId: string }
): OutdatedEntryProduct[] {
  const rows = database
    .select()
    .from(entryProducts)
    .innerJoin(entries, eq(entryProducts.entryId, entries.id))
    .innerJoin(products, eq(entryProducts.productId, products.id))
    .where(
      and(
        eq(entryProducts.productId, input.productId),
        eq(entries.userId, input.userId),
        isActiveProductOf(input.userId),
        lt(entryProducts.productRevision, products.revision)
      )
    )
    .orderBy(desc(entries.consumedAt), asc(entryProducts.sortOrder))
    .all();

  return rows.flatMap(row => {
    const entryProduct = row.entry_products;
    const current = entryProductNutrition(
      row.products,
      entryProduct.amountGrams
    );
    if (snapshotMatches(entryProduct, row.products)) return [];
    return [
      {
        entryProduct,
        entry: {
          id: row.entries.id,
          title: row.entries.title,
          consumedAt: row.entries.consumedAt,
        },
        localDate: row.entries.localDate,
        current,
      },
    ];
  });
}

/**
 * Moves the given entry products to the current revision of their product, so that
 * they are no longer outdated. The name and nutrition of `entryProductIds` become
 * those of the current revision. `keptEntryProductIds` keep their name and
 * nutrition. Amounts do not change. Every entry product must use the product and
 * belong to the user.
 */
export function applyProductRevisionToEntryProducts(
  database: NutritionDatabase,
  input: {
    userId: string;
    productId: string;
    entryProductIds: string[];
    keptEntryProductIds?: string[];
    updatedAt?: Date;
  }
): EntryProduct[] {
  const kept = new Set(input.keptEntryProductIds);
  const entryProductIds = [...new Set([...input.entryProductIds, ...kept])];
  if (entryProductIds.length === 0) return [];
  const updatedAt = input.updatedAt ?? new Date();

  return database.transaction(tx => {
    const product = tx
      .select()
      .from(products)
      .where(
        and(eq(products.id, input.productId), isActiveProductOf(input.userId))
      )
      .get();
    if (!product) throw new Error('The product is missing or archived');
    const rows = tx
      .select()
      .from(entryProducts)
      .innerJoin(entries, eq(entryProducts.entryId, entries.id))
      .where(
        and(
          inArray(entryProducts.id, entryProductIds),
          eq(entryProducts.productId, product.id),
          eq(entries.userId, input.userId)
        )
      )
      .all();
    if (rows.length !== entryProductIds.length) {
      throw new Error('An entry product does not use this product');
    }
    for (const { entry_products: entryProduct } of rows) {
      tx.update(entryProducts)
        .set(
          kept.has(entryProduct.id)
            ? { productRevision: product.revision, updatedAt }
            : {
                productRevision: product.revision,
                productName: product.name,
                ...entryProductNutrition(product, entryProduct.amountGrams),
                updatedAt,
              }
        )
        .where(eq(entryProducts.id, entryProduct.id))
        .run();
    }
    return tx
      .select()
      .from(entryProducts)
      .where(inArray(entryProducts.id, entryProductIds))
      .all();
  });
}

/**
 * Merges the active product `mergeId` into the active product `keepId` of the
 * same user, in one transaction. Every entry product of the merged product moves to
 * the kept product at its current revision and takes its name and nutrition.
 * The merged product is archived. The kept product does not change, and gets a
 * "merged" event whose `sourceText` is the name of the merged product.
 *
 * Returns the number of moved entry products. Throws when a product is missing or
 * archived, or when both ids are the same.
 */
export function mergeProducts(
  database: NutritionDatabase,
  input: {
    userId: string;
    keepId: string;
    mergeId: string;
    eventId: string;
    method?: ProductEvent['method'];
    mergedAt?: Date;
  }
): number {
  if (input.keepId === input.mergeId) {
    throw new Error('A product cannot merge into itself');
  }
  const mergedAt = input.mergedAt ?? new Date();

  return database.transaction(tx => {
    const productRows = tx
      .select()
      .from(products)
      .where(
        and(
          inArray(products.id, [input.keepId, input.mergeId]),
          isActiveProductOf(input.userId)
        )
      )
      .all();
    const kept = productRows.find(row => row.id === input.keepId);
    const merged = productRows.find(row => row.id === input.mergeId);
    if (!kept || !merged) {
      throw new Error('A product is missing or archived');
    }
    const rows = tx
      .select()
      .from(entryProducts)
      .innerJoin(entries, eq(entryProducts.entryId, entries.id))
      .where(
        and(
          eq(entryProducts.productId, merged.id),
          eq(entries.userId, input.userId)
        )
      )
      .all();
    for (const { entry_products: entryProduct } of rows) {
      tx.update(entryProducts)
        .set({
          productId: kept.id,
          productRevision: kept.revision,
          productName: kept.name,
          ...entryProductNutrition(kept, entryProduct.amountGrams),
          updatedAt: mergedAt,
        })
        .where(eq(entryProducts.id, entryProduct.id))
        .run();
    }
    tx.update(products)
      .set({ archivedAt: mergedAt, updatedAt: mergedAt })
      .where(eq(products.id, merged.id))
      .run();
    tx.insert(productEvents)
      .values({
        id: input.eventId,
        productId: kept.id,
        action: 'merged',
        sourceText: merged.name,
        method: input.method ?? 'manual',
        revision: kept.revision,
        occurredAt: mergedAt,
      })
      .run();
    return rows.length;
  });
}
