import { recentAgentActivity } from '../queries/agents';
import { createEntryWithProducts } from '../queries/log';
import { confirmProductLabel } from '../queries/products';
import { products } from '../schema';
import { createSqliteTestDb } from './helpers/sqlite-test-db';

const userId = 'user-agents';

describe('agent queries', () => {
  it('merges parsed entries, parsed products and verifications, newest first', async () => {
    const { db } = createSqliteTestDb();
    await db.insert(products).values({
      id: 'ham',
      userId,
      name: 'Serrano ham',
      caloriesKcalPer100g: 241,
      proteinGramsPer100g: 30,
      carbohydrateGramsPer100g: 0.5,
      fatGramsPer100g: 13,
      method: 'parse',
      createdAt: new Date('2026-09-12T09:14:00.000Z'),
    });
    confirmProductLabel(db, {
      eventId: 'event-1',
      userId,
      id: 'ham',
      confirmedAt: new Date('2026-09-12T09:20:00.000Z'),
    });
    createEntryWithProducts(db, {
      entry: {
        id: 'entry',
        userId,
        localDate: '2026-09-18',
        slot: 'breakfast',
        title: 'Toast',
        consumedAt: new Date('2026-09-18T08:12:00.000Z'),
        method: 'parse',
      },
      entryProducts: [
        { id: 'entry-product', productId: 'ham', amountGrams: 40 },
      ],
    });

    const activity = recentAgentActivity(db, { userId, limit: 10 });
    expect(activity.map(item => item.kind)).toEqual([
      'entry',
      'product-verified',
      'product-created',
    ]);
    expect(activity[0]).toMatchObject({
      entryProductCount: 1,
      slot: 'breakfast',
    });
    expect(activity[2]).toMatchObject({ needsVerification: false });
  });
});
