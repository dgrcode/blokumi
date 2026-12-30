import { selectAccountRecords } from '../queries/account-records';
import { recentAgentActivity } from '../queries/agents';
import {
  addProductToEntry,
  deleteEntry,
  getEntryDetail,
  moveEntryToSlot,
  removeEntryProduct,
  renameEntry,
  replaceEntryProduct,
  restoreEntryProduct,
  updateEntryProductAmounts,
} from '../queries/entries';
import { createEntryWithProducts } from '../queries/log';
import {
  applyProductRevisionToEntryProducts,
  archiveProduct,
  confirmProductLabel,
  countProductUses,
  createProduct,
  getProductRow,
  listMatchingProducts,
  listOutdatedEntryProducts,
  listProductDailyGrams,
  listProductEvents,
  listProductsWithBarcode,
  listProductUses,
  mergeProducts,
  searchProducts,
  updateProduct,
  usualEntryProductGrams,
} from '../queries/products';
import {
  getDayLog,
  getLoggedDayNutrition,
  getSevenDayNutrition,
} from '../queries/read-models';
import {
  getEffectiveTargets,
  getTargetsInRange,
  saveTargets,
} from '../queries/targets';
import {
  entries,
  entryProducts,
  nutritionTargets,
  productEvents,
  products,
} from '../schema';
import { createSqliteTestDb } from './helpers/sqlite-test-db';

const owner = 'user-owner';
const intruder = 'user-intruder';
const localDate = '2026-09-18';
const productId = 'ham';
const since = new Date('2026-09-01T00:00:00.000Z');
const later = new Date('2026-09-30T00:00:00.000Z');
const ownerAmountGrams = 40;

/** A database with a product, a parsed entry and targets of `owner`. */
function ownerDatabase() {
  const { db } = createSqliteTestDb();
  createProduct(
    db,
    {
      id: productId,
      userId: owner,
      name: 'Serrano ham',
      barcode: '8410000000000',
      caloriesKcalPer100g: 241,
      proteinGramsPer100g: 30,
      carbohydrateGramsPer100g: 0.5,
      fatGramsPer100g: 13,
      method: 'parse',
    },
    { id: 'event-created' }
  );
  createEntryWithProducts(db, {
    entry: {
      id: 'entry',
      userId: owner,
      localDate,
      slot: 'breakfast',
      title: 'Toast',
      consumedAt: new Date('2026-09-18T08:12:00.000Z'),
      method: 'parse',
    },
    entryProducts: [
      { id: 'entry-product', productId, amountGrams: ownerAmountGrams },
    ],
  });
  updateProduct(db, {
    eventId: 'event-updated',
    id: productId,
    userId: owner,
    patch: { caloriesKcalPer100g: 250 },
  });
  confirmProductLabel(db, {
    eventId: 'event-verified',
    userId: owner,
    id: productId,
    confirmedAt: new Date('2026-09-18T09:00:00.000Z'),
  });
  saveTargets(db, {
    id: 'targets',
    userId: owner,
    effectiveFrom: since,
    targets: { calories: 2350, protein: 170, carbohydrate: 240, fat: 75 },
  });
  return db;
}

type Database = ReturnType<typeof ownerDatabase>;

/** Adds a product and an entry of `intruder`, so that a write can mix them with the rows of `owner`. */
function addIntruderRows(db: Database) {
  createProduct(
    db,
    {
      id: 'intruder-ham',
      userId: intruder,
      name: 'Cooked ham',
      caloriesKcalPer100g: 120,
      proteinGramsPer100g: 20,
      carbohydrateGramsPer100g: 1,
      fatGramsPer100g: 4,
      method: 'manual',
    },
    { id: 'event-intruder-created' }
  );
  createEntryWithProducts(db, {
    entry: {
      id: 'intruder-entry',
      userId: intruder,
      localDate,
      slot: 'lunch',
      title: 'Sandwich',
      consumedAt: new Date('2026-09-18T13:00:00.000Z'),
      method: 'pick',
    },
    entryProducts: [
      {
        id: 'intruder-entry-product',
        productId: 'intruder-ham',
        amountGrams: 30,
      },
    ],
  });
}

/** Every row of every table. */
function allRows(db: Database) {
  return [
    products,
    productEvents,
    entries,
    entryProducts,
    nutritionTargets,
  ].map(table => db.select().from(table).all());
}

/** Each write query, called by `intruder` on a row of `owner` or with a product of `owner`. */
function intruderWrites(db: Database): (() => unknown)[] {
  const ownerEntryProduct = db.select().from(entryProducts).all()[0]!;
  return [
    () =>
      moveEntryToSlot(db, {
        userId: intruder,
        entryId: 'entry',
        slot: 'dinner',
      }),
    () => renameEntry(db, { userId: intruder, id: 'entry', title: 'Taken' }),
    () => deleteEntry(db, { userId: intruder, id: 'entry' }),
    () =>
      addProductToEntry(db, {
        userId: intruder,
        entryId: 'entry',
        id: 'added-to-owner-entry',
        productId: 'intruder-ham',
        amountGrams: 10,
      }),
    () =>
      addProductToEntry(db, {
        userId: intruder,
        entryId: 'intruder-entry',
        id: 'added-owner-product',
        productId,
        amountGrams: 10,
      }),
    () =>
      removeEntryProduct(db, {
        userId: intruder,
        entryId: 'entry',
        entryProductId: 'entry-product',
      }),
    () =>
      restoreEntryProduct(db, {
        userId: intruder,
        entryProduct: { ...ownerEntryProduct, id: 'restored' },
      }),
    () =>
      updateEntryProductAmounts(db, {
        userId: intruder,
        entryId: 'entry',
        amounts: [{ id: 'entry-product', amountGrams: 99 }],
      }),
    () =>
      replaceEntryProduct(db, {
        userId: intruder,
        entryId: 'entry',
        entryProductId: 'entry-product',
        productId: 'intruder-ham',
      }),
    () =>
      replaceEntryProduct(db, {
        userId: intruder,
        entryId: 'intruder-entry',
        entryProductId: 'intruder-entry-product',
        productId,
      }),
    () =>
      applyProductRevisionToEntryProducts(db, {
        userId: intruder,
        productId,
        entryProductIds: ['entry-product'],
      }),
    () => archiveProduct(db, { userId: intruder, id: productId }),
    () =>
      mergeProducts(db, {
        userId: intruder,
        keepId: 'intruder-ham',
        mergeId: productId,
        eventId: 'event-merge-owner',
      }),
    () =>
      mergeProducts(db, {
        userId: intruder,
        keepId: productId,
        mergeId: 'intruder-ham',
        eventId: 'event-merge-into-owner',
      }),
    () =>
      updateProduct(db, {
        eventId: 'event-intruder-update',
        id: productId,
        userId: intruder,
        patch: { caloriesKcalPer100g: 1 },
      }),
    () =>
      confirmProductLabel(db, {
        eventId: 'event-intruder-verify',
        userId: intruder,
        id: productId,
      }),
    () =>
      createEntryWithProducts(db, {
        entry: {
          id: 'intruder-entry-with-owner-product',
          userId: intruder,
          localDate,
          slot: 'dinner',
          title: 'Ham',
          consumedAt: new Date('2026-09-18T20:00:00.000Z'),
          method: 'pick',
        },
        entryProducts: [
          { id: 'taken-entry-product', productId, amountGrams: 10 },
        ],
      }),
  ];
}

/** Each read query, called for one account, as a value that is empty when the account has no data. */
function readAll(db: Database, userId: string) {
  return {
    recentAgentActivity: recentAgentActivity(db, { userId, limit: 10 }),
    getEntryDetail: getEntryDetail(db, { userId, id: 'entry' }),
    searchProducts: searchProducts(db, { userId }),
    listMatchingProducts: listMatchingProducts(db, { userId, query: 'ham' }),
    listProductUses: listProductUses(db, { userId, since }),
    listProductsWithBarcode: listProductsWithBarcode(db, {
      userId,
      barcode: '8410000000000',
    }),
    getProductRow: getProductRow(db, { userId, id: productId }),
    listProductEvents: listProductEvents(db, { userId, productId }),
    listProductDailyGrams: listProductDailyGrams(db, {
      userId,
      productId,
      fromLocalDate: '2026-09-01',
    }),
    countProductUses: countProductUses(db, { userId, productId }),
    usualEntryProductGrams:
      usualEntryProductGrams(db, { userId, productId }) === ownerAmountGrams,
    listOutdatedEntryProducts: listOutdatedEntryProducts(db, {
      userId,
      productId,
    }),
    getDayLog: getDayLog(db, { userId, localDate }).totals.caloriesKcal,
    getLoggedDayNutrition: [
      ...getLoggedDayNutrition(db, {
        userId,
        startLocalDate: localDate,
        endLocalDate: localDate,
      }).values(),
    ],
    getSevenDayNutrition: getSevenDayNutrition(db, {
      userId,
      endLocalDate: localDate,
    }).days.filter(day => day.caloriesKcal > 0),
    ...selectAccountRecords(db, userId),
    getEffectiveTargets: getEffectiveTargets(db, { userId, at: later }),
    getTargetsInRange: getTargetsInRange(db, {
      userId,
      start: since,
      end: later,
    }),
  };
}

function isEmpty(value: unknown): boolean {
  if (value == null || value === 0 || value === false) return true;
  return Array.isArray(value) && value.length === 0;
}

describe('the read queries', () => {
  it('return the data of the account that owns it', () => {
    const db = ownerDatabase();

    const empty = Object.entries(readAll(db, owner))
      .filter(([, value]) => isEmpty(value))
      .map(([name]) => name);
    expect(empty).toEqual([]);
  });

  it('return nothing of another account', () => {
    const db = ownerDatabase();

    const leaked = Object.entries(readAll(db, 'user-other'))
      .filter(([, value]) => !isEmpty(value))
      .map(([name]) => name);
    expect(leaked).toEqual([]);
  });
});

describe('the write queries', () => {
  it('change nothing of another account', () => {
    const db = ownerDatabase();
    addIntruderRows(db);
    const before = allRows(db);

    const refusal =
      /no longer available|missing or archived|does not belong to this entry/;
    for (const write of intruderWrites(db)) {
      try {
        write();
      } catch (error) {
        expect((error as Error).message).toMatch(refusal);
      }
    }

    expect(allRows(db)).toEqual(before);
  });
});
