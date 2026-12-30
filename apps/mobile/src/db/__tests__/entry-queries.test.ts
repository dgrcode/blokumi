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
import { createProduct, updateProduct } from '../queries/products';
import { entryProducts } from '../schema';
import { createSqliteTestDb } from './helpers/sqlite-test-db';

const userId = 'user-entries';

function seedEntry() {
  const { db } = createSqliteTestDb();
  createProduct(
    db,
    {
      id: 'product-bread',
      userId,
      name: 'Sourdough bread',
      caloriesKcalPer100g: 250,
      proteinGramsPer100g: 9,
      carbohydrateGramsPer100g: 50,
      fatGramsPer100g: 1,
      method: 'manual',
    },
    { id: 'event-1' }
  );
  createProduct(
    db,
    {
      id: 'product-oil',
      userId,
      name: 'Olive oil',
      caloriesKcalPer100g: 900,
      proteinGramsPer100g: 0,
      carbohydrateGramsPer100g: 0,
      fatGramsPer100g: 100,
      method: 'manual',
    },
    { id: 'event-2' }
  );
  createEntryWithProducts(db, {
    entry: {
      id: 'entry-toast',
      userId,
      localDate: '2026-09-18',
      slot: 'breakfast',
      title: 'Toast',
      consumedAt: new Date('2026-09-18T08:10:00.000Z'),
      method: 'pick',
    },
    entryProducts: [
      {
        id: 'entry-product-bread',
        productId: 'product-bread',
        amountGrams: 80,
      },
    ],
  });
  return db;
}

describe('entry queries', () => {
  it('reads an entry with its entry products for its owner only', () => {
    const db = seedEntry();
    const detail = getEntryDetail(db, { userId, id: 'entry-toast' });
    expect(detail?.entry.slot).toBe('breakfast');
    expect(
      detail?.entryProducts.map(entryProduct => entryProduct.amountGrams)
    ).toEqual([80]);
    expect(detail?.entryProducts[0]?.product.id).toBe('product-bread');
    expect(
      getEntryDetail(db, { userId: 'other-user', id: 'entry-toast' })
    ).toBeNull();
  });

  it('moves an entry to another slot of the same day', () => {
    const db = seedEntry();
    const moved = moveEntryToSlot(db, {
      userId,
      entryId: 'entry-toast',
      slot: 'mid_morning',
    });
    expect(moved).toMatchObject({
      localDate: '2026-09-18',
      slot: 'mid_morning',
    });
    expect(() =>
      moveEntryToSlot(db, {
        userId: 'other-user',
        entryId: 'entry-toast',
        slot: 'lunch',
      })
    ).toThrow('no longer available');
  });

  it('rescales the logged snapshot, not the current product', () => {
    const db = seedEntry();
    updateProduct(db, {
      eventId: 'event-3',
      id: 'product-bread',
      userId,
      patch: { proteinGramsPer100g: 20 },
    });
    const [bread] = updateEntryProductAmounts(db, {
      userId,
      entryId: 'entry-toast',
      amounts: [{ id: 'entry-product-bread', amountGrams: 40 }],
    });
    expect(bread).toMatchObject({
      amountGrams: 40,
      proteinGrams: 3.6,
      carbohydrateGrams: 20,
      caloriesKcal: 100,
    });
  });

  it('replaces the product of an entry product and keeps its grams', () => {
    const db = seedEntry();
    const entryProduct = replaceEntryProduct(db, {
      userId,
      entryId: 'entry-toast',
      entryProductId: 'entry-product-bread',
      productId: 'product-oil',
    });
    expect(entryProduct).toMatchObject({
      id: 'entry-product-bread',
      productId: 'product-oil',
      productName: 'Olive oil',
      amountGrams: 80,
      fatGrams: 80,
      proteinGrams: 0,
    });
    const detail = getEntryDetail(db, { userId, id: 'entry-toast' });
    expect(detail?.entry.title).toBe('Toast');
  });

  it('gives the entry the new product name when its title was the old one', () => {
    const db = seedEntry();
    renameEntry(db, {
      userId,
      id: 'entry-toast',
      title: 'Sourdough bread',
    });
    replaceEntryProduct(db, {
      userId,
      entryId: 'entry-toast',
      entryProductId: 'entry-product-bread',
      productId: 'product-oil',
    });
    const detail = getEntryDetail(db, { userId, id: 'entry-toast' });
    expect(detail?.entry.title).toBe('Olive oil');
  });

  it('rejects a replace for another user', () => {
    const db = seedEntry();
    expect(() =>
      replaceEntryProduct(db, {
        userId: 'other-user',
        entryId: 'entry-toast',
        entryProductId: 'entry-product-bread',
        productId: 'product-oil',
      })
    ).toThrow('does not belong');
  });

  it('renames an entry for its owner only and rejects an empty title', () => {
    const db = seedEntry();
    expect(
      renameEntry(db, { userId, id: 'entry-toast', title: '  Toast  ' })
    ).toMatchObject({ title: 'Toast' });
    expect(
      renameEntry(db, {
        userId: 'other-user',
        id: 'entry-toast',
        title: 'Stolen',
      })
    ).toBeUndefined();
    expect(() =>
      renameEntry(db, { userId, id: 'entry-toast', title: '   ' })
    ).toThrow(RangeError);
  });

  it('rejects a zero amount and an entry product from another entry', () => {
    const db = seedEntry();
    expect(() =>
      updateEntryProductAmounts(db, {
        userId,
        entryId: 'entry-toast',
        amounts: [{ id: 'entry-product-bread', amountGrams: 0 }],
      })
    ).toThrow(RangeError);
    expect(() =>
      updateEntryProductAmounts(db, {
        userId,
        entryId: 'entry-toast',
        amounts: [{ id: 'unknown', amountGrams: 10 }],
      })
    ).toThrow();
  });

  it('adds an entry product after the existing ones', () => {
    const db = seedEntry();
    const oil = addProductToEntry(db, {
      userId,
      entryId: 'entry-toast',
      id: 'entry-product-oil',
      productId: 'product-oil',
      amountGrams: 10,
    });
    expect(oil).toMatchObject({ sortOrder: 1, fatGrams: 10, caloriesKcal: 90 });
  });

  it('deletes an entry and its entry products', () => {
    const db = seedEntry();
    expect(deleteEntry(db, { userId: 'other-user', id: 'entry-toast' })).toBe(
      false
    );
    expect(deleteEntry(db, { userId, id: 'entry-toast' })).toBe(true);
    expect(getEntryDetail(db, { userId, id: 'entry-toast' })).toBeNull();
    expect(db.select().from(entryProducts).all()).toHaveLength(0);
  });

  it('removes one entry product for its owner only, and restores it in place', () => {
    const db = seedEntry();
    addProductToEntry(db, {
      userId,
      entryId: 'entry-toast',
      id: 'entry-product-oil',
      productId: 'product-oil',
      amountGrams: 10,
    });
    const remove = (input: { userId: string; entryProductId: string }) =>
      removeEntryProduct(db, { ...input, entryId: 'entry-toast' });
    const entryProductIds = () =>
      getEntryDetail(db, { userId, id: 'entry-toast' })?.entryProducts.map(
        entryProduct => entryProduct.id
      );
    expect(
      remove({ userId: 'other-user', entryProductId: 'entry-product-oil' })
    ).toBeNull();
    expect(remove({ userId, entryProductId: 'unknown' })).toBeNull();

    const removed = remove({ userId, entryProductId: 'entry-product-bread' });
    expect(removed?.id).toBe('entry-product-bread');
    expect(entryProductIds()).toEqual(['entry-product-oil']);

    expect(
      restoreEntryProduct(db, {
        userId: 'other-user',
        entryProduct: removed!,
      })
    ).toBe(false);
    expect(restoreEntryProduct(db, { userId, entryProduct: removed! })).toBe(
      true
    );
    expect(entryProductIds()).toEqual([
      'entry-product-bread',
      'entry-product-oil',
    ]);
  });
});
