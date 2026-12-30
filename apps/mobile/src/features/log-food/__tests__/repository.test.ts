import { createSqliteTestDb } from '@/db/__tests__/helpers/sqlite-test-db';
import { createProduct } from '@/db/queries/products';
import { getDayLog } from '@/db/queries/read-models';
import type { Product } from '@/db/schema';
import { entryTitleFromProducts, logPickedProducts } from '../repository';
import type { PickedProduct } from '../types';

const userId = 'user-log-food';

describe('saved-products add flow', () => {
  it('creates a manual entry with durable product snapshots in today’s explicit slot', () => {
    const { db } = createSqliteTestDb();
    const product = createProduct(
      db,
      {
        id: 'product-yogurt',
        userId,
        name: 'Greek yogurt',
        caloriesKcalPer100g: 97,
        proteinGramsPer100g: 9,
        carbohydrateGramsPer100g: 3.9,
        fatGramsPer100g: 5,
        method: 'manual',
      },
      { id: 'event-1' }
    );
    const pickedProducts: PickedProduct[] = [{ product, grams: 150 }];
    const consumedAt = new Date('2026-08-20T10:15:00.000Z');
    const ids = ['entry-yogurt', 'entry-product-yogurt'];

    const saved = logPickedProducts(
      db,
      {
        userId,
        localDate: '2026-08-20',
        consumedAt,
        slot: 'mid_morning',
        products: pickedProducts,
      },
      () => ids.shift()!
    );

    expect(saved.entry).toMatchObject({
      userId,
      title: 'Greek yogurt',
      method: 'pick',
      consumedAt,
    });
    expect(saved.entryProducts[0]).toMatchObject({
      productId: 'product-yogurt',
      productRevision: 1,
      amountGrams: 150,
      caloriesKcal: 145.5,
      proteinGrams: 13.5,
    });

    const day = getDayLog(db, { userId, localDate: '2026-08-20' });
    expect(day.slots).toHaveLength(1);
    expect(day.slots[0]?.slot).toBe('mid_morning');
    expect(day.slots[0]?.entries[0]?.id).toBe(saved.entry.id);
  });

  it('builds an honest title and rejects an empty pick', () => {
    const product = { id: 'product-oats', name: 'Oats' } as Product;
    const banana = { id: 'product-banana', name: 'Banana' } as Product;

    expect(
      entryTitleFromProducts([
        { product, grams: 80 },
        { product: banana, grams: 100 },
      ])
    ).toBe('Oats + 1 more');
    expect(() => entryTitleFromProducts([])).toThrow('must contain a product');
  });
});
