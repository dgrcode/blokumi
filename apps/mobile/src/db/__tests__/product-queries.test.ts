import { eq } from 'drizzle-orm';
import { createEntryWithProducts } from '../queries/log';
import {
  applyProductRevisionToEntryProducts,
  archiveProduct,
  confirmProductLabel,
  countProductUses,
  createProduct,
  defaultEntryProductGrams,
  listOutdatedEntryProducts,
  listProductEvents,
  listProductUses,
  searchProducts,
  updateProduct,
  usualEntryProductGrams,
  type UpdateProductPatch,
} from '../queries/products';
import { entryProducts, products } from '../schema';
import { createSqliteTestDb } from './helpers/sqlite-test-db';

const userId = 'user-products';

describe('product queries', () => {
  it('increases the revision only when the nutrition changes', () => {
    const { db } = createSqliteTestDb();
    createProduct(
      db,
      {
        id: 'product-rice',
        userId,
        name: 'Rice',
        caloriesKcalPer100g: 123,
        proteinGramsPer100g: 2.7,
        carbohydrateGramsPer100g: 26,
        fatGramsPer100g: 1,
        method: 'manual',
      },
      { id: 'event-rice' }
    );
    const update = (eventId: string, patch: UpdateProductPatch) =>
      updateProduct(db, {
        eventId,
        id: 'product-rice',
        userId,
        patch,
      });

    expect(
      update('event-rename', {
        name: 'Brown rice',
        brand: 'Farm',
        tags: ['arroz'],
        ingredients: 'Rice',
        caloriesKcalPer100g: 123.001,
      })
    ).toMatchObject({ name: 'Brown rice', revision: 1 });
    expect(
      update('event-nutrition', { caloriesKcalPer100g: 123.01 })
    ).toMatchObject({ revision: 2 });
    expect(
      listProductEvents(db, { userId, productId: 'product-rice' }).map(
        event => [event.action, event.revision]
      )
    ).toEqual([
      ['created', 1],
      ['updated', 1],
      ['updated', 2],
    ]);
  });

  it('stores nutrition per 100 g with at most 2 decimals', () => {
    const { db } = createSqliteTestDb();
    const created = createProduct(
      db,
      {
        id: 'product-long',
        userId,
        name: 'Long decimals',
        caloriesKcalPer100g: 4.432234324,
        proteinGramsPer100g: 234.2342342,
        carbohydrateGramsPer100g: 0,
        fatGramsPer100g: 10.416666,
        method: 'manual',
      },
      { id: 'event-long' }
    );
    expect(created).toMatchObject({
      caloriesKcalPer100g: 4.43,
      proteinGramsPer100g: 234.23,
      carbohydrateGramsPer100g: 0,
      fatGramsPer100g: 10.42,
    });

    const updated = updateProduct(db, {
      eventId: 'event-long-update',
      id: 'product-long',
      userId,
      patch: { carbohydrateGramsPer100g: 1.23456 },
    });
    expect(updated).toMatchObject({
      carbohydrateGramsPer100g: 1.23,
      fatGramsPer100g: 10.42,
    });
  });

  it('rounds the nutrition of a product that an entry creates', () => {
    const { db } = createSqliteTestDb();
    const created = createEntryWithProducts(db, {
      entry: {
        id: 'entry-long',
        userId,
        localDate: '2026-09-10',
        slot: 'breakfast',
        title: 'Bowl',
        consumedAt: new Date('2026-09-10T08:00:00.000Z'),
        method: 'parse',
      },
      newProducts: [
        {
          eventId: 'event-long',
          product: {
            id: 'product-long',
            userId,
            name: 'Long decimals',
            caloriesKcalPer100g: 133.333333,
            proteinGramsPer100g: 0,
            carbohydrateGramsPer100g: 0,
            fatGramsPer100g: 0,
            method: 'parse',
          },
        },
      ],
      entryProducts: [
        {
          id: 'entry-product-long',
          productId: 'product-long',
          amountGrams: 100,
        },
      ],
    });
    expect(created.entryProducts[0]).toMatchObject({ caloriesKcal: 133.33 });
  });

  it('creates, searches, revisions and archives reusable products', () => {
    const { db } = createSqliteTestDb();
    createProduct(
      db,
      {
        id: 'product-oil',
        userId,
        name: 'Olive oil',
        brand: 'Kitchen staple',
        caloriesKcalPer100g: 884,
        proteinGramsPer100g: 0,
        carbohydrateGramsPer100g: 0,
        fatGramsPer100g: 100,
        method: 'manual',
      },
      { id: 'event-1' }
    );
    createProduct(
      db,
      {
        id: 'product-whey',
        userId,
        name: '100% whey',
        caloriesKcalPer100g: 380,
        proteinGramsPer100g: 75,
        carbohydrateGramsPer100g: 8,
        fatGramsPer100g: 4,
        method: 'manual',
      },
      { id: 'event-2' }
    );
    createProduct(
      db,
      {
        id: 'other-user-oil',
        userId: 'other-user',
        name: 'Olive oil',
        caloriesKcalPer100g: 884,
        proteinGramsPer100g: 0,
        carbohydrateGramsPer100g: 0,
        fatGramsPer100g: 100,
        method: 'manual',
      },
      { id: 'event-3' }
    );

    expect(
      searchProducts(db, { userId, query: 'OLIVE' }).map(p => p.id)
    ).toEqual(['product-oil']);
    expect(searchProducts(db, { userId, query: '%' }).map(p => p.id)).toEqual([
      'product-whey',
    ]);

    const updatedAt = new Date('2026-08-20T10:00:00.000Z');
    const updated = updateProduct(db, {
      eventId: 'event-8',
      id: 'product-oil',
      userId,
      patch: { brand: 'House bottle', fatGramsPer100g: 99.9 },
      updatedAt,
    });
    expect(updated).toMatchObject({
      revision: 2,
      brand: 'House bottle',
      fatGramsPer100g: 99.9,
      updatedAt,
    });

    const archivedAt = new Date('2026-08-20T11:00:00.000Z');
    expect(
      archiveProduct(db, {
        id: 'product-oil',
        userId,
        archivedAt,
      })
    ).toMatchObject({ archivedAt });
    expect(searchProducts(db, { userId, query: 'olive' })).toEqual([]);
  });

  it('finds a product without regard to accents, and by its tags', () => {
    const { db } = createSqliteTestDb();
    const base = {
      userId,
      caloriesKcalPer100g: 100,
      proteinGramsPer100g: 1,
      carbohydrateGramsPer100g: 1,
      fatGramsPer100g: 1,
      method: 'manual',
    } as const;
    createProduct(
      db,
      { ...base, id: 'product-ham', name: 'Jamón serrano' },
      { id: 'event-ham' }
    );
    createProduct(
      db,
      { ...base, id: 'product-milk', name: 'Leite', tags: ['Leche', 'milk'] },
      { id: 'event-milk' }
    );
    createProduct(
      db,
      { ...base, id: 'product-plain', name: 'Jamon cocido' },
      { id: 'event-plain' }
    );
    const ids = (query: string) =>
      searchProducts(db, { userId, query }).map(p => p.id);

    expect(ids('jamon')).toEqual(['product-plain', 'product-ham']);
    expect(ids('JAMÓN')).toEqual(['product-plain', 'product-ham']);
    expect(ids('lec')).toEqual(['product-milk']);
    expect(ids('leché')).toEqual(['product-milk']);
    expect(ids('milk')).toEqual(['product-milk']);
    expect(
      searchProducts(db, { userId, query: 'jamon', limit: 1 })
    ).toHaveLength(1);
  });

  it("cannot update another user's product", () => {
    const { db } = createSqliteTestDb();
    createProduct(
      db,
      {
        id: 'private-product',
        userId,
        name: 'Private product',
        caloriesKcalPer100g: 100,
        proteinGramsPer100g: 1,
        carbohydrateGramsPer100g: 1,
        fatGramsPer100g: 1,
        method: 'manual',
      },
      { id: 'event-4' }
    );

    expect(
      updateProduct(db, {
        eventId: 'event-9',
        id: 'private-product',
        userId: 'other-user',
        patch: { name: 'Taken over' },
      })
    ).toBeUndefined();
  });
});

describe('product verification and use', () => {
  it('confirms a label without a new revision and counts uses per user', () => {
    const { db } = createSqliteTestDb();
    createProduct(
      db,
      {
        id: 'product-ham',
        userId: 'user-verify',
        name: 'Serrano ham',
        caloriesKcalPer100g: 241,
        proteinGramsPer100g: 30,
        carbohydrateGramsPer100g: 0.5,
        fatGramsPer100g: 13,
        method: 'parse',
      },
      { id: 'event-5' }
    );
    const confirmedAt = new Date('2026-09-12T09:20:00.000Z');
    const confirmed = confirmProductLabel(db, {
      eventId: 'event-12',
      userId: 'user-verify',
      id: 'product-ham',
      confirmedAt,
    });
    expect(confirmed).toMatchObject({
      revision: 1,
      labelConfirmedAt: confirmedAt,
    });
    expect(
      confirmProductLabel(db, {
        eventId: 'event-13',
        userId: 'other-user',
        id: 'product-ham',
      })
    ).toBeUndefined();
    createEntryWithProducts(db, {
      entry: {
        id: 'entry',
        userId: 'user-verify',
        localDate: '2026-09-12',
        slot: 'breakfast',
        title: 'Toast',
        consumedAt: new Date('2026-09-12T08:00:00.000Z'),
        method: 'pick',
      },
      entryProducts: [
        { id: 'a', productId: 'product-ham', amountGrams: 30 },
        { id: 'b', productId: 'product-ham', amountGrams: 10 },
      ],
    });
    expect(
      countProductUses(db, {
        userId: 'user-verify',
        productId: 'product-ham',
      })
    ).toBe(2);
    expect(
      countProductUses(db, {
        userId: 'other-user',
        productId: 'product-ham',
      })
    ).toBe(0);
  });
});

describe('product uses', () => {
  const owner = 'user-uses';

  it('lists the logged entry products of a user from a date on', () => {
    const { db } = createSqliteTestDb();
    createProduct(
      db,
      {
        id: 'coffee',
        userId: owner,
        name: 'Coffee',
        caloriesKcalPer100g: 2,
        proteinGramsPer100g: 0,
        carbohydrateGramsPer100g: 0,
        fatGramsPer100g: 0,
        method: 'manual',
      },
      { id: 'event-coffee' }
    );
    for (const [day, consumedAt] of [
      ['2026-10-01', '2026-10-01T08:00:00.000Z'],
      ['2026-10-20', '2026-10-20T08:30:00.000Z'],
    ] as const) {
      createEntryWithProducts(db, {
        entry: {
          id: `entry-${day}`,
          userId: owner,
          localDate: day,
          slot: 'breakfast',
          title: 'Coffee',
          consumedAt: new Date(consumedAt),
          method: 'pick',
        },
        entryProducts: [
          { id: `entry-product-${day}`, productId: 'coffee', amountGrams: 200 },
        ],
      });
    }

    expect(
      listProductUses(db, {
        userId: owner,
        since: new Date('2026-10-10T00:00:00.000Z'),
      })
    ).toEqual([
      {
        productId: 'coffee',
        entryId: 'entry-2026-10-20',
        localDate: '2026-10-20',
        slot: 'breakfast',
        consumedAt: new Date('2026-10-20T08:30:00.000Z'),
      },
    ]);
    expect(
      usualEntryProductGrams(db, { userId: owner, productId: 'coffee' })
    ).toBe(200);
    expect(
      listProductUses(db, {
        userId: 'other-user',
        since: new Date('2026-01-01T00:00:00.000Z'),
      })
    ).toEqual([]);
  });
});

describe('usual entry product', () => {
  const owner = 'user-entry-product';

  function seed(amounts: number[]) {
    const { db } = createSqliteTestDb();
    createProduct(
      db,
      {
        id: 'oats',
        userId: owner,
        name: 'Oats',
        caloriesKcalPer100g: 380,
        proteinGramsPer100g: 13,
        carbohydrateGramsPer100g: 60,
        fatGramsPer100g: 7,
        method: 'manual',
      },
      { id: 'event-oats' }
    );
    createEntryWithProducts(db, {
      entry: {
        id: 'entry',
        userId: owner,
        localDate: '2026-10-01',
        slot: 'breakfast',
        title: 'Oats',
        consumedAt: new Date('2026-10-01T08:00:00.000Z'),
        method: 'pick',
      },
      entryProducts: amounts.map((amountGrams, index) => ({
        id: `entry-product-${index}`,
        productId: 'oats',
        amountGrams,
      })),
    });
    return db;
  }

  it('is the median of the logged amounts', () => {
    const odd = seed([80, 40, 300]);
    expect(
      usualEntryProductGrams(odd, { userId: owner, productId: 'oats' })
    ).toBe(80);

    const even = seed([40, 300, 45.25, 80]);
    expect(
      usualEntryProductGrams(even, { userId: owner, productId: 'oats' })
    ).toBe(62.6);
  });

  it('is the default for a product that the user never logged', () => {
    const db = seed([80]);
    expect(
      usualEntryProductGrams(db, {
        userId: 'other-user',
        productId: 'oats',
      })
    ).toBe(defaultEntryProductGrams);
  });
});

describe('outdated product uses', () => {
  const owner = 'user-outdated';

  function seed() {
    const { db } = createSqliteTestDb();
    createProduct(
      db,
      {
        id: 'product-yogurt',
        userId: owner,
        name: 'Yogurt',
        caloriesKcalPer100g: 200,
        proteinGramsPer100g: 5,
        carbohydrateGramsPer100g: 10,
        fatGramsPer100g: 15,
        method: 'parse',
      },
      { id: 'event-6' }
    );
    createProduct(
      db,
      {
        id: 'product-oats',
        userId: owner,
        name: 'Oats',
        caloriesKcalPer100g: 380,
        proteinGramsPer100g: 13,
        carbohydrateGramsPer100g: 60,
        fatGramsPer100g: 7,
        method: 'manual',
      },
      { id: 'event-7' }
    );
    createEntryWithProducts(db, {
      entry: {
        id: 'entry-old',
        userId: owner,
        localDate: '2026-09-10',
        slot: 'breakfast',
        title: 'Bowl',
        consumedAt: new Date('2026-09-10T08:00:00.000Z'),
        method: 'parse',
      },
      entryProducts: [
        { id: 'old-yogurt', productId: 'product-yogurt', amountGrams: 150 },
        { id: 'old-oats', productId: 'product-oats', amountGrams: 40 },
      ],
    });
    createEntryWithProducts(db, {
      entry: {
        id: 'entry-newer',
        userId: owner,
        localDate: '2026-09-11',
        slot: 'breakfast',
        title: 'Snack',
        consumedAt: new Date('2026-09-11T08:00:00.000Z'),
        method: 'pick',
      },
      entryProducts: [
        { id: 'newer-yogurt', productId: 'product-yogurt', amountGrams: 50 },
      ],
    });
    updateProduct(db, {
      eventId: 'event-10',
      id: 'product-yogurt',
      userId: owner,
      patch: {
        name: 'Greek yogurt',
        caloriesKcalPer100g: 100,
        fatGramsPer100g: 5,
      },
    });
    createEntryWithProducts(db, {
      entry: {
        id: 'entry-current',
        userId: owner,
        localDate: '2026-09-11',
        slot: 'breakfast',
        title: 'Lunch',
        consumedAt: new Date('2026-09-11T13:00:00.000Z'),
        method: 'pick',
      },
      entryProducts: [
        { id: 'current-yogurt', productId: 'product-yogurt', amountGrams: 80 },
      ],
    });
    return db;
  }

  it('lists only entry products logged with an older revision, newest first', () => {
    const db = seed();
    const uses = listOutdatedEntryProducts(db, {
      userId: owner,
      productId: 'product-yogurt',
    });

    expect(uses.map(use => use.entryProduct.id)).toEqual([
      'newer-yogurt',
      'old-yogurt',
    ]);
    expect(uses[1]).toMatchObject({
      entry: { id: 'entry-old', title: 'Bowl' },
      localDate: '2026-09-10',
      entryProduct: { productRevision: 1, caloriesKcal: 300 },
      current: { caloriesKcal: 150, fatGrams: 7.5 },
    });
    expect(
      listOutdatedEntryProducts(db, {
        userId: 'other-user',
        productId: 'product-yogurt',
      })
    ).toEqual([]);
  });

  it('resnapshots the selected entry products at the current revision', () => {
    const db = seed();
    const updatedAt = new Date('2026-09-12T10:00:00.000Z');
    const updated = applyProductRevisionToEntryProducts(db, {
      userId: owner,
      productId: 'product-yogurt',
      entryProductIds: ['old-yogurt'],
      updatedAt,
    });

    expect(updated).toEqual([
      expect.objectContaining({
        id: 'old-yogurt',
        productRevision: 2,
        productName: 'Greek yogurt',
        amountGrams: 150,
        caloriesKcal: 150,
        proteinGrams: 7.5,
        carbohydrateGrams: 15,
        fatGrams: 7.5,
        updatedAt,
      }),
    ]);
    const rows = db.select().from(entryProducts).all();
    const byId = new Map(rows.map(row => [row.id, row]));
    expect(byId.get('newer-yogurt')).toMatchObject({
      productRevision: 1,
      caloriesKcal: 100,
    });
    expect(byId.get('old-oats')).toMatchObject({ caloriesKcal: 152 });
    expect(
      listOutdatedEntryProducts(db, {
        userId: owner,
        productId: 'product-yogurt',
      }).map(use => use.entryProduct.id)
    ).toEqual(['newer-yogurt']);
  });

  it('moves kept entry products to the current revision with their old values', () => {
    const db = seed();
    const before = db
      .select()
      .from(entryProducts)
      .all()
      .find(row => row.id === 'old-yogurt');
    const [kept] = applyProductRevisionToEntryProducts(db, {
      userId: owner,
      productId: 'product-yogurt',
      entryProductIds: [],
      keptEntryProductIds: ['old-yogurt'],
    });

    expect(before).toMatchObject({ productRevision: 1 });
    expect(kept).toMatchObject({
      productRevision: 2,
      productName: before?.productName,
      caloriesKcal: before?.caloriesKcal,
      proteinGrams: before?.proteinGrams,
    });
    expect(
      listOutdatedEntryProducts(db, {
        userId: owner,
        productId: 'product-yogurt',
      }).map(use => use.entryProduct.id)
    ).toEqual(['newer-yogurt']);
  });

  it('skips entry products whose older revision has the current values', () => {
    const db = seed();
    updateProduct(db, {
      eventId: 'event-11',
      id: 'product-yogurt',
      userId: owner,
      patch: {
        name: 'Yogurt',
        caloriesKcalPer100g: 200,
        fatGramsPer100g: 15,
      },
    });

    expect(
      listOutdatedEntryProducts(db, {
        userId: owner,
        productId: 'product-yogurt',
      })
    ).toMatchObject([
      {
        entryProduct: { id: 'current-yogurt', productRevision: 2 },
        current: { caloriesKcal: 160 },
      },
    ]);
  });

  it('compares nutrition per 100 g rounded to 2 decimals', async () => {
    const db = seed();
    // A product and an entry product that keep more than 2 decimals.
    await db
      .update(products)
      .set({ caloriesKcalPer100g: 100.004, revision: 3 })
      .where(eq(products.id, 'product-yogurt'));
    await db
      .update(entryProducts)
      .set({
        amountGrams: 150,
        caloriesKcal: 149.99655,
        proteinGrams: 7.5,
        carbohydrateGrams: 15,
        fatGrams: 7.5,
      })
      .where(eq(entryProducts.id, 'old-yogurt'));

    expect(
      listOutdatedEntryProducts(db, {
        userId: owner,
        productId: 'product-yogurt',
      }).map(use => use.entryProduct.id)
    ).not.toContain('old-yogurt');
  });

  it('rejects entry products of another product or another user and changes nothing', () => {
    const db = seed();
    expect(() =>
      applyProductRevisionToEntryProducts(db, {
        userId: owner,
        productId: 'product-yogurt',
        entryProductIds: ['old-yogurt', 'old-oats'],
      })
    ).toThrow('An entry product does not use this product');
    expect(() =>
      applyProductRevisionToEntryProducts(db, {
        userId: 'other-user',
        productId: 'product-yogurt',
        entryProductIds: ['old-yogurt'],
      })
    ).toThrow('The product is missing or archived');

    const rows = db.select().from(entryProducts).all();
    expect(rows.find(row => row.id === 'old-yogurt')).toMatchObject({
      productRevision: 1,
      caloriesKcal: 300,
    });
  });
});
