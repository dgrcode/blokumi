import { createEntryWithProducts } from '../queries/log';
import {
  confirmProductLabel,
  createProduct,
  getProductRow,
  listProductDailyGrams,
  listProductEvents,
  mergeProducts,
  updateProduct,
} from '../queries/products';
import { entryProducts } from '../schema';
import { createSqliteTestDb } from './helpers/sqlite-test-db';

const userId = 'user-events';

const ham = {
  id: 'product-ham',
  userId,
  name: 'Serrano ham',
  caloriesKcalPer100g: 241,
  proteinGramsPer100g: 30,
  carbohydrateGramsPer100g: 0.5,
  fatGramsPer100g: 13,
  method: 'manual',
} as const;

describe('product events', () => {
  it('records creation, each revision and verification in order', () => {
    const { db } = createSqliteTestDb();
    createProduct(db, ham, { id: 'event-created' });
    updateProduct(db, {
      id: ham.id,
      userId,
      patch: { fatGramsPer100g: 12 },
      eventId: 'event-updated',
      updatedAt: new Date('2099-01-01T10:00:00.000Z'),
    });
    updateProduct(db, {
      id: ham.id,
      userId,
      patch: {},
      eventId: 'event-empty',
    });
    confirmProductLabel(db, {
      userId,
      id: ham.id,
      eventId: 'event-verified',
      confirmedAt: new Date('2099-01-02T10:00:00.000Z'),
    });

    const events = listProductEvents(db, { userId, productId: ham.id });
    expect(
      events.map(({ id, action, method, revision }) => ({
        id,
        action,
        method,
        revision,
      }))
    ).toEqual([
      {
        id: 'event-created',
        action: 'created',
        method: 'manual',
        revision: 1,
      },
      {
        id: 'event-updated',
        action: 'updated',
        method: 'manual',
        revision: 2,
      },
      {
        id: 'event-verified',
        action: 'verified',
        method: 'manual',
        revision: 2,
      },
    ]);
    expect(
      listProductEvents(db, { userId: 'other-user', productId: ham.id })
    ).toEqual([]);
  });

  it('verifies in the same revision as a scan update, with its method', () => {
    const { db } = createSqliteTestDb();
    createProduct(db, { ...ham, method: 'parse' }, { id: 'event-created' });
    const scannedAt = new Date('2099-01-01T10:00:00.000Z');
    const product = updateProduct(db, {
      id: ham.id,
      userId,
      patch: { fatGramsPer100g: 12, barcode: '8480000000000' },
      eventId: 'event-updated',
      method: 'barcode_scan',
      verify: { eventId: 'event-verified' },
      updatedAt: scannedAt,
    });

    expect(product).toMatchObject({ revision: 2, labelConfirmedAt: scannedAt });
    const events = listProductEvents(db, { userId, productId: ham.id });
    expect(
      events.map(({ id, action, method, revision }) => ({
        id,
        action,
        method,
        revision,
      }))
    ).toEqual([
      { id: 'event-created', action: 'created', method: 'parse', revision: 1 },
      {
        id: 'event-updated',
        action: 'updated',
        method: 'barcode_scan',
        revision: 2,
      },
      {
        id: 'event-verified',
        action: 'verified',
        method: 'barcode_scan',
        revision: 2,
      },
    ]);
  });

  it('creates a verified product with the method of the scan', () => {
    const { db } = createSqliteTestDb();
    const product = createProduct(db, ham, {
      id: 'event-created',
      verify: { eventId: 'event-verified', method: 'barcode_scan' },
    });
    expect(product.labelConfirmedAt).toBeInstanceOf(Date);
    const events = listProductEvents(db, {
      userId,
      productId: ham.id,
    });
    expect(
      events.map(event => [event.action, event.method, event.revision])
    ).toEqual([
      ['created', 'manual', 1],
      ['verified', 'barcode_scan', 1],
    ]);
  });

  it('only verifies when a verifying update has an empty patch', () => {
    const { db } = createSqliteTestDb();
    createProduct(db, { ...ham, method: 'parse' }, { id: 'event-created' });
    const product = updateProduct(db, {
      id: ham.id,
      userId,
      patch: {},
      eventId: 'event-unused',
      method: 'open_food_facts_search',
      verify: { eventId: 'event-verified' },
    });

    expect(product?.revision).toBe(1);
    expect(product?.labelConfirmedAt).toBeInstanceOf(Date);
    const events = listProductEvents(db, { userId, productId: ham.id });
    expect(events.map(({ action, method }) => ({ action, method }))).toEqual([
      { action: 'created', method: 'parse' },
      { action: 'verified', method: 'open_food_facts_search' },
    ]);
  });

  it('gives a product that a parse creates the text of its entry', () => {
    const { db } = createSqliteTestDb();
    createEntryWithProducts(db, {
      entry: {
        id: 'entry',
        userId,
        localDate: '2026-09-12',
        slot: 'breakfast',
        title: 'Toast with ham',
        consumedAt: new Date('2026-09-12T08:00:00.000Z'),
        method: 'parse',
        sourceText: 'two toasts with 40 g of serrano ham',
      },
      entryProducts: [
        { id: 'entry-product', productId: ham.id, amountGrams: 40 },
      ],
      newProducts: [
        {
          product: { ...ham, method: 'parse' },
          eventId: 'event-parse',
        },
      ],
    });

    const [event] = listProductEvents(db, {
      userId,
      productId: ham.id,
    });
    expect(event).toMatchObject({
      action: 'created',
      method: 'parse',
      sourceText: 'two toasts with 40 g of serrano ham',
    });
  });
});

describe('merge products', () => {
  const beans = {
    ...ham,
    id: 'product-beans',
    name: 'Cooked white beans',
    caloriesKcalPer100g: 100,
    proteinGramsPer100g: 7,
    carbohydrateGramsPer100g: 15,
    fatGramsPer100g: 1,
  } as const;
  const duplicate = {
    ...beans,
    id: 'product-duplicate',
    name: 'White beans',
    caloriesKcalPer100g: 120,
  } as const;

  function logEntryProducts() {
    const { db } = createSqliteTestDb();
    createProduct(db, beans, { id: 'event-beans' });
    updateProduct(db, {
      id: beans.id,
      userId,
      patch: { fatGramsPer100g: 0.5 },
      eventId: 'event-beans-2',
    });
    createProduct(db, duplicate, { id: 'event-duplicate' });
    createEntryWithProducts(db, {
      entry: {
        id: 'entry',
        userId,
        localDate: '2026-09-12',
        slot: 'breakfast',
        title: 'Beans',
        consumedAt: new Date('2026-09-12T08:00:00.000Z'),
        method: 'pick',
      },
      entryProducts: [
        { id: 'entry-product-kept', productId: beans.id, amountGrams: 100 },
        {
          id: 'entry-product-moved',
          productId: duplicate.id,
          amountGrams: 200,
        },
      ],
    });
    return db;
  }

  it('moves the entry products to the latest revision of the kept product', () => {
    const db = logEntryProducts();

    const moved = mergeProducts(db, {
      userId,
      keepId: beans.id,
      mergeId: duplicate.id,
      eventId: 'event-merged',
      method: 'barcode_scan',
    });

    expect(moved).toBe(1);
    const rows = db.select().from(entryProducts).all();
    expect(rows.find(row => row.id === 'entry-product-moved')).toMatchObject({
      productId: beans.id,
      productRevision: 2,
      productName: 'Cooked white beans',
      caloriesKcal: 200,
      proteinGrams: 14,
      carbohydrateGrams: 30,
      fatGrams: 1,
    });
    expect(rows.find(row => row.id === 'entry-product-kept')).toMatchObject({
      productId: beans.id,
      caloriesKcal: 100,
    });
    expect(getProductRow(db, { userId, id: duplicate.id })).toBeUndefined();
    expect(getProductRow(db, { userId, id: beans.id })).toMatchObject({
      revision: 2,
      caloriesKcalPer100g: 100,
    });

    const events = listProductEvents(db, { userId, productId: beans.id });
    expect(events.at(-1)).toMatchObject({
      id: 'event-merged',
      action: 'merged',
      method: 'barcode_scan',
      sourceText: 'White beans',
      revision: 2,
    });
  });

  it('changes nothing when a product is missing or the same', () => {
    const db = logEntryProducts();

    expect(() =>
      mergeProducts(db, {
        userId: 'other-user',
        keepId: beans.id,
        mergeId: duplicate.id,
        eventId: 'event-merged',
      })
    ).toThrow('missing or archived');
    expect(() =>
      mergeProducts(db, {
        userId,
        keepId: beans.id,
        mergeId: beans.id,
        eventId: 'event-merged',
      })
    ).toThrow('cannot merge into itself');

    const rows = db.select().from(entryProducts).all();
    expect(rows.find(row => row.id === 'entry-product-moved')).toMatchObject({
      productId: duplicate.id,
    });
    expect(getProductRow(db, { userId, id: duplicate.id })).toBeDefined();
  });
});

describe('product daily grams', () => {
  it('sums the grams of each local date from the first date on', () => {
    const { db } = createSqliteTestDb();
    createProduct(db, ham, { id: 'event-created' });
    const entries = [
      { id: 'entry-old', localDate: '2026-09-01', grams: [50] },
      { id: 'entry-a', localDate: '2026-09-12', grams: [30, 10] },
      { id: 'entry-a2', localDate: '2026-09-12', grams: [20] },
      { id: 'entry-b', localDate: '2026-09-14', grams: [15] },
    ];
    for (const entry of entries) {
      createEntryWithProducts(db, {
        entry: {
          id: entry.id,
          userId,
          localDate: entry.localDate,
          slot: 'breakfast',
          title: 'Ham',
          consumedAt: new Date('2026-09-12T08:00:00.000Z'),
          method: 'pick',
        },
        entryProducts: entry.grams.map((amountGrams, index) => ({
          id: `${entry.id}-${index}`,
          productId: ham.id,
          amountGrams,
        })),
      });
    }

    expect(
      listProductDailyGrams(db, {
        userId,
        productId: ham.id,
        fromLocalDate: '2026-09-10',
      })
    ).toEqual([
      { localDate: '2026-09-12', grams: 60 },
      { localDate: '2026-09-14', grams: 15 },
    ]);
  });
});
