import { createSqliteTestDb } from '@/db/__tests__/helpers/sqlite-test-db';
import { entries, entryProducts, products } from '@/db/schema';
import { usePendingEntries } from '@/features/log-food/pending-entries-store';
import { fixtures, isFixtureName, seedPrefix } from '../seed';

let mockDb: ReturnType<typeof createSqliteTestDb>['db'];

jest.mock('@/lib/posthog', () => ({
  posthog: { captureException: jest.fn() },
}));

jest.mock('@/db', () => ({
  get db() {
    return mockDb;
  },
}));

const userId = 'user-seed';

function counts() {
  return {
    products: mockDb.select().from(products).all().length,
    entries: mockDb.select().from(entries).all().length,
    entryProducts: mockDb.select().from(entryProducts).all().length,
  };
}

describe('seed fixtures', () => {
  beforeEach(() => {
    mockDb = createSqliteTestDb().db;
  });

  it('adds products with ids that do not contain the user id', () => {
    fixtures.products(userId);

    const rows = mockDb.select().from(products).all();
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.map(row => row.id)).toContain(`${seedPrefix}product-oats`);
    expect(rows.every(row => !row.id.includes(userId))).toBe(true);
    expect(
      rows.filter(row => row.method !== 'manual').map(row => row.id)
    ).toEqual([
      `${seedPrefix}product-granola`,
      `${seedPrefix}product-soup`,
      `${seedPrefix}product-spread`,
    ]);
    expect(counts()).toMatchObject({ entries: 0 });
  });

  it('adds two entries on the given day, and a second run changes nothing', () => {
    fixtures.basic(userId, '2026-12-05');
    const first = counts();
    fixtures.basic(userId, '2026-12-05');

    expect(first).toMatchObject({ entries: 2, entryProducts: 5 });
    expect(counts()).toEqual(first);
    const titles = mockDb
      .select()
      .from(entries)
      .all()
      .map(row => row.title);
    expect(titles.sort()).toEqual(['Chicken and rice bowl', 'Eggs on toast']);
  });

  it('adds one failed pending entry for each cause, and a second run changes nothing', () => {
    usePendingEntries.setState({ entries: [] });
    fixtures.failedPendingEntries(userId, '2026-12-05');
    fixtures.failedPendingEntries(userId, '2026-12-05');

    const entries = usePendingEntries.getState().entries;
    expect(entries.map(entry => entry.failure)).toEqual([
      'storage',
      'network',
      'other',
    ]);
    expect(entries.every(entry => entry.status === 'error')).toBe(true);
  });

  it('adds the basic entries on each of the 7 days before today', () => {
    fixtures.week(userId, '2026-12-05');

    const days = new Set(
      mockDb
        .select()
        .from(entries)
        .all()
        .map(row =>
          row.id.slice(
            `${seedPrefix}entry-`.length,
            `${seedPrefix}entry-`.length + 10
          )
        )
    );
    expect([...days].sort()).toEqual([
      '2026-11-28',
      '2026-11-29',
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
    ]);
    expect(counts()).toMatchObject({ entries: 14 });
  });

  it('knows only the fixtures that exist', () => {
    expect(isFixtureName('basic')).toBe(true);
    expect(isFixtureName('toString')).toBe(false);
    expect(isFixtureName(undefined)).toBe(false);
  });
});
