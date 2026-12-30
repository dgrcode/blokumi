import { eq } from 'drizzle-orm';
import { createEntryWithProducts } from '../queries/log';
import { createProduct } from '../queries/products';
import { getDayLog, getSevenDayNutrition } from '../queries/read-models';
import { entries, entryProducts } from '../schema';
import { createSqliteTestDb } from './helpers/sqlite-test-db';

const userId = 'user-log';

function seedProduct(db: ReturnType<typeof createSqliteTestDb>['db']) {
  createProduct(
    db,
    {
      id: 'product-bread',
      userId,
      name: 'Sourdough bread',
      caloriesKcalPer100g: 255,
      proteinGramsPer100g: 9,
      carbohydrateGramsPer100g: 48,
      fatGramsPer100g: 1.6,
      method: 'manual',
    },
    { id: 'event-1' }
  );
}

describe('log queries and read models', () => {
  it('atomically creates nutrition snapshots and builds grouped day totals', () => {
    const { db } = createSqliteTestDb();
    seedProduct(db);
    createProduct(
      db,
      {
        id: 'product-oil',
        userId,
        name: 'Olive oil',
        caloriesKcalPer100g: 884,
        proteinGramsPer100g: 0,
        carbohydrateGramsPer100g: 0,
        fatGramsPer100g: 100,
        method: 'manual',
      },
      { id: 'event-2' }
    );
    const breakfast = createEntryWithProducts(db, {
      entry: {
        id: 'entry-toast',
        userId,
        localDate: '2026-08-20',
        slot: 'breakfast',
        title: 'Toast',
        consumedAt: new Date('2026-08-20T07:52:00.000Z'),
        method: 'pick',
      },
      entryProducts: [
        {
          id: 'entry-product-bread',
          productId: 'product-bread',
          amountGrams: 60,
        },
      ],
    });
    createEntryWithProducts(db, {
      entry: {
        id: 'entry-oil',
        userId,
        localDate: '2026-08-20',
        slot: 'lunch',
        title: 'Olive oil',
        consumedAt: new Date('2026-08-20T13:40:00.000Z'),
        method: 'pick',
      },
      entryProducts: [
        { id: 'entry-product-oil', productId: 'product-oil', amountGrams: 8 },
      ],
    });

    expect(breakfast.entryProducts[0]).toMatchObject({
      productRevision: 1,
      productName: 'Sourdough bread',
      amountGrams: 60,
      caloriesKcal: 153,
    });

    const day = getDayLog(db, { userId, localDate: '2026-08-20' });
    expect(day.slots.map(slot => slot.slot)).toEqual(['breakfast', 'lunch']);
    expect(day.slots[0]?.entries[0]?.entryProducts[0]?.id).toBe(
      'entry-product-bread'
    );
    expect(day.slots[0]?.totals.proteinGrams).toBeCloseTo(5.4);
    expect(day.totals.caloriesKcal).toBeCloseTo(223.72);
    expect(day.totals.fatGrams).toBeCloseTo(8.96);
  });

  it('rolls back the entry when an entry product insert fails', () => {
    const { db } = createSqliteTestDb();
    seedProduct(db);

    expect(() =>
      createEntryWithProducts(db, {
        entry: {
          id: 'entry-rollback',
          userId,
          localDate: '2026-08-20',
          slot: 'breakfast',
          title: 'Must roll back',
          consumedAt: new Date('2026-08-20T08:00:00.000Z'),
          method: 'pick',
        },
        entryProducts: [
          { id: 'duplicate-id', productId: 'product-bread', amountGrams: 20 },
          { id: 'duplicate-id', productId: 'product-bread', amountGrams: 30 },
        ],
      })
    ).toThrow();

    expect(
      db.select().from(entries).where(eq(entries.id, 'entry-rollback')).all()
    ).toEqual([]);
    expect(db.select().from(entryProducts).all()).toEqual([]);
  });

  it('orders the slots of a day by the slot order, not by the time', () => {
    const { db } = createSqliteTestDb();
    seedProduct(db);
    for (const [id, slot, consumedAt] of [
      ['entry-late', 'late_evening', '2026-08-20T00:30:00.000Z'],
      ['entry-breakfast', 'breakfast', '2026-08-20T08:00:00.000Z'],
    ] as const) {
      createEntryWithProducts(db, {
        entry: {
          id,
          userId,
          localDate: '2026-08-20',
          slot,
          title: 'Bread',
          consumedAt: new Date(consumedAt),
          method: 'pick',
        },
        entryProducts: [
          { id: `${id}-0`, productId: 'product-bread', amountGrams: 20 },
        ],
      });
    }

    const day = getDayLog(db, { userId, localDate: '2026-08-20' });
    expect(day.slots.map(slot => slot.slot)).toEqual([
      'breakfast',
      'late_evening',
    ]);
  });

  it('rejects an invalid local date', () => {
    const { db } = createSqliteTestDb();
    seedProduct(db);

    expect(() =>
      createEntryWithProducts(db, {
        entry: {
          id: 'invalid-date-entry',
          userId,
          localDate: '2026-02-30',
          slot: 'breakfast',
          title: 'Bread',
          consumedAt: new Date('2026-03-02T08:00:00.000Z'),
          method: 'pick',
        },
        entryProducts: [
          { id: 'invalid-date-0', productId: 'product-bread', amountGrams: 20 },
        ],
      })
    ).toThrow('Expected a valid YYYY-MM-DD date');
  });

  it('returns seven days, with zero for a day without entries', () => {
    const { db } = createSqliteTestDb();
    seedProduct(db);
    createEntryWithProducts(db, {
      entry: {
        id: 'entry-first-day',
        userId,
        localDate: '2026-08-14',
        slot: 'breakfast',
        title: 'Bread',
        consumedAt: new Date('2026-08-14T08:00:00.000Z'),
        method: 'pick',
      },
      entryProducts: [
        {
          id: 'entry-product-first-day',
          productId: 'product-bread',
          amountGrams: 100,
        },
      ],
    });

    const week = getSevenDayNutrition(db, {
      userId,
      endLocalDate: '2026-08-20',
    });
    expect(week.days).toHaveLength(7);
    expect(week.days[0]?.localDate).toBe('2026-08-14');
    expect(week.days[6]).toMatchObject({
      localDate: '2026-08-20',
      caloriesKcal: 0,
    });
    expect(week.days[0]?.caloriesKcal).toBeCloseTo(255);
    expect(week.days[0]?.proteinGrams).toBeCloseTo(9);
  });
});
