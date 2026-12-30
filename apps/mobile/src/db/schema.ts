import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
  type AnySQLiteColumn,
} from 'drizzle-orm/sqlite-core';
import {
  entryMethodValues,
  productEventActionValues,
  productEventMethodValues,
  productMethodValues,
  slotValues,
} from '@workspace/shared/schemas/nutrition';

const now = sql`(unixepoch() * 1000)`;

/** A check condition that allows only `values` in `column`. */
function oneOf(column: AnySQLiteColumn, values: readonly string[]) {
  const list = values.map(value => `'${value.replaceAll("'", "''")}'`);
  return sql`${column} in ${sql.raw(`(${list.join(', ')})`)}`;
}

/** A reusable food record whose nutrition is always expressed per 100 g. */
export const products = sqliteTable(
  'products',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    name: text('name').notNull(),
    brand: text('brand'),
    barcode: text('barcode'),
    ingredients: text('ingredients'),
    /** Extra words that find the product in a search, such as its name in another language. */
    tags: text('tags', { mode: 'json' })
      .$type<string[]>()
      .notNull()
      .default([]),
    caloriesKcalPer100g: real('calories_kcal_per_100g').notNull(),
    proteinGramsPer100g: real('protein_grams_per_100g').notNull(),
    carbohydrateGramsPer100g: real('carbohydrate_grams_per_100g').notNull(),
    fatGramsPer100g: real('fat_grams_per_100g').notNull(),
    revision: integer('revision').notNull().default(1),
    method: text('method', { enum: productMethodValues }).notNull(),
    labelConfirmedAt: integer('label_confirmed_at', {
      mode: 'timestamp_ms',
    }),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(now),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(now),
    archivedAt: integer('archived_at', { mode: 'timestamp_ms' }),
  },
  table => [
    index('products_user_id_name_idx').on(table.userId, table.name),
    index('products_user_id_barcode_idx').on(table.userId, table.barcode),
    check('products_revision_check', sql`${table.revision} > 0`),
    check(
      'products_nutrition_non_negative_check',
      sql`${table.caloriesKcalPer100g} >= 0 and ${table.proteinGramsPer100g} >= 0 and ${table.carbohydrateGramsPer100g} >= 0 and ${table.fatGramsPer100g} >= 0`
    ),
    check('products_method_check', oneOf(table.method, productMethodValues)),
  ]
);

/** One change to a product, for the product's history. */
export const productEvents = sqliteTable(
  'product_events',
  {
    id: text('id').primaryKey(),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    action: text('action', { enum: productEventActionValues }).notNull(),
    /** The text that caused the event, such as a logged message. Null when there is none. */
    sourceText: text('source_text'),
    /** How the data of the event came in. See `productEventMethodValues`. */
    method: text('method', { enum: productEventMethodValues })
      .notNull()
      .default('manual'),
    /** The product revision after the event. */
    revision: integer('revision').notNull(),
    occurredAt: integer('occurred_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(now),
  },
  table => [
    index('product_events_product_occurred_at_idx').on(
      table.productId,
      table.occurredAt
    ),
    check('product_events_revision_check', sql`${table.revision} > 0`),
    check(
      'product_events_action_check',
      oneOf(table.action, productEventActionValues)
    ),
    check(
      'product_events_method_check',
      oneOf(table.method, productEventMethodValues)
    ),
  ]
);

/** One logging action, which may contain any number of entry products. */
export const entries = sqliteTable(
  'entries',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    /** The local calendar day of the entry, as `YYYY-MM-DD`. */
    localDate: text('local_date').notNull(),
    slot: text('slot', { enum: slotValues }).notNull(),
    title: text('title').notNull(),
    consumedAt: integer('consumed_at', { mode: 'timestamp_ms' }).notNull(),
    method: text('method', { enum: entryMethodValues }).notNull(),
    sourceText: text('source_text'),
    /** Local files of the photos that the entry was parsed from. Empty when it had none. */
    sourceImageUris: text('source_image_uris', { mode: 'json' })
      .$type<string[]>()
      .notNull()
      .default([]),
    /**
     * The row in the server's `parse_logs` that produced this entry.
     * There is no local table to reference. It is null for a manual entry.
     */
    parseLogId: text('parse_log_id'),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(now),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(now),
  },
  table => [
    index('entries_user_local_date_idx').on(table.userId, table.localDate),
    index('entries_user_consumed_at_idx').on(table.userId, table.consumedAt),
    check('entries_method_check', oneOf(table.method, entryMethodValues)),
    check('entries_slot_check', oneOf(table.slot, slotValues)),
  ]
);

/**
 * An entry product within an entry. Nutrition and product identity are snapshotted so
 * an edited or archived product does not change historical totals.
 */
export const entryProducts = sqliteTable(
  'entry_products',
  {
    id: text('id').primaryKey(),
    entryId: text('entry_id')
      .notNull()
      .references(() => entries.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    productRevision: integer('product_revision').notNull(),
    productName: text('product_name').notNull(),
    amountGrams: real('amount_grams').notNull(),
    caloriesKcal: real('calories_kcal').notNull(),
    proteinGrams: real('protein_grams').notNull(),
    carbohydrateGrams: real('carbohydrate_grams').notNull(),
    fatGrams: real('fat_grams').notNull(),
    sortOrder: integer('sort_order').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(now),
    updatedAt: integer('updated_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(now),
  },
  table => [
    index('entry_products_entry_order_idx').on(table.entryId, table.sortOrder),
    index('entry_products_product_id_idx').on(table.productId),
    check('entry_products_revision_check', sql`${table.productRevision} > 0`),
    check('entry_products_amount_check', sql`${table.amountGrams} > 0`),
    check('entry_products_sort_order_check', sql`${table.sortOrder} >= 0`),
    check(
      'entry_products_nutrition_non_negative_check',
      sql`${table.caloriesKcal} >= 0 and ${table.proteinGrams} >= 0 and ${table.carbohydrateGrams} >= 0 and ${table.fatGrams} >= 0`
    ),
  ]
);

/**
 * The daily targets of a user, one row for each save. A row applies from
 * `effective_from` until the next row of the user, so a past day keeps the
 * targets that it had. Calories are in kcal, and the macros are in grams.
 */
export const nutritionTargets = sqliteTable(
  'nutrition_targets',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    effectiveFrom: integer('effective_from', {
      mode: 'timestamp_ms',
    }).notNull(),
    calories: real('calories').notNull(),
    protein: real('protein').notNull(),
    carbohydrate: real('carbohydrate').notNull(),
    fat: real('fat').notNull(),
    createdAt: integer('created_at', { mode: 'timestamp_ms' })
      .notNull()
      .default(now),
  },
  table => [
    uniqueIndex('nutrition_targets_user_from_uidx').on(
      table.userId,
      table.effectiveFrom
    ),
    check(
      'nutrition_targets_non_negative_check',
      sql`${table.calories} >= 0 and ${table.protein} >= 0 and ${table.carbohydrate} >= 0 and ${table.fat} >= 0`
    ),
  ]
);

export type Product = typeof products.$inferSelect;
export type NewProduct = typeof products.$inferInsert;
export type ProductEvent = typeof productEvents.$inferSelect;
export type NewProductEvent = typeof productEvents.$inferInsert;
export type Entry = typeof entries.$inferSelect;
export type NewEntry = typeof entries.$inferInsert;
export type EntryProduct = typeof entryProducts.$inferSelect;
export type NutritionTarget = typeof nutritionTargets.$inferSelect;
