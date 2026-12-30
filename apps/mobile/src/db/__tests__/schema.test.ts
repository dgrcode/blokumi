import { nutritionTargets, products } from '@/db/schema';
import { createSqliteTestDb } from './helpers/sqlite-test-db';

const userId = 'user-1';

describe('nutrition database schema', () => {
  it('stores one targets row per instant and rejects a negative target', async () => {
    const { db } = createSqliteTestDb();
    const effectiveFrom = new Date('2026-08-01T00:00:00.000Z');
    const targets = {
      calories: 2350,
      protein: 170,
      carbohydrate: 240,
      fat: 75,
    };

    await db
      .insert(nutritionTargets)
      .values({ id: 'targets-1', userId, effectiveFrom, ...targets });
    await expect(
      db
        .insert(nutritionTargets)
        .values({ id: 'targets-2', userId, effectiveFrom, ...targets })
    ).rejects.toThrow();
    await expect(
      db.insert(nutritionTargets).values({
        id: 'invalid-targets',
        userId,
        effectiveFrom: new Date('2026-09-01T00:00:00.000Z'),
        ...targets,
        protein: -1,
      })
    ).rejects.toThrow();
  });

  it('rejects invalid product nutrition in SQLite', async () => {
    const { db } = createSqliteTestDb();

    await expect(
      db.insert(products).values({
        id: 'invalid-product',
        userId,
        name: 'Impossible food',
        caloriesKcalPer100g: -1,
        proteinGramsPer100g: 0,
        carbohydrateGramsPer100g: 0,
        fatGramsPer100g: 0,
        method: 'manual',
      })
    ).rejects.toThrow();
  });
});
