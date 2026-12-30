import {
  getEffectiveTargets,
  getTargetsInRange,
  saveTargets,
} from '../queries/targets';
import { nutritionTargets } from '../schema';
import { createSqliteTestDb } from './helpers/sqlite-test-db';

const userId = 'user-targets';
const firstTargets = {
  calories: 2350,
  protein: 170,
  carbohydrate: 240,
  fat: 75,
};
const august1 = new Date('2026-08-01T00:00:00.000Z');
const august20 = new Date('2026-08-20T00:00:00.000Z');
const august30 = new Date('2026-08-30T00:00:00.000Z');

describe('target queries', () => {
  it('reads the latest targets that start at or before an instant', () => {
    const { db } = createSqliteTestDb();
    saveTargets(db, {
      id: 'aug01',
      userId,
      effectiveFrom: august1,
      targets: firstTargets,
    });
    saveTargets(db, {
      id: 'aug30',
      userId,
      effectiveFrom: august30,
      targets: { ...firstTargets, protein: 190 },
    });
    saveTargets(db, {
      id: 'aug20',
      userId,
      effectiveFrom: august20,
      targets: { ...firstTargets, protein: 180 },
    });

    const before = new Date('2026-07-31T00:00:00.000Z');
    expect(getEffectiveTargets(db, { userId, at: before })).toBe(undefined);
    expect(getEffectiveTargets(db, { userId, at: august20 })).toMatchObject({
      id: 'aug20',
      protein: 180,
    });
    expect(getEffectiveTargets(db, { userId, at: august30 })).toMatchObject({
      id: 'aug30',
      protein: 190,
    });
    expect(
      getEffectiveTargets(db, { userId: 'other-user', at: august30 })
    ).toBe(undefined);
  });

  it('lists the targets of a range with the targets in force at its start', () => {
    const { db } = createSqliteTestDb();
    for (const [id, effectiveFrom] of [
      ['aug01', august1],
      ['aug20', august20],
      ['aug30', august30],
    ] as const) {
      saveTargets(db, {
        id,
        userId,
        effectiveFrom,
        targets: { ...firstTargets, calories: effectiveFrom.getUTCDate() },
      });
    }

    const rows = getTargetsInRange(db, {
      userId,
      start: new Date('2026-08-10T00:00:00.000Z'),
      end: new Date('2026-08-25T00:00:00.000Z'),
    });
    expect(rows.map(row => row.id)).toEqual(['aug20', 'aug01']);
  });

  it('writes nothing when the targets do not change', () => {
    const { db } = createSqliteTestDb();
    saveTargets(db, {
      id: 'first',
      userId,
      effectiveFrom: august1,
      targets: firstTargets,
    });
    const saved = saveTargets(db, {
      id: 'same',
      userId,
      effectiveFrom: august20,
      targets: firstTargets,
    });

    expect(saved.id).toBe('first');
    expect(db.select().from(nutritionTargets).all()).toHaveLength(1);
  });

  it('replaces the targets at the same effective instant', () => {
    const { db } = createSqliteTestDb();
    saveTargets(db, {
      id: 'first',
      userId,
      effectiveFrom: august20,
      targets: firstTargets,
    });
    saveTargets(db, {
      id: 'replacement',
      userId,
      effectiveFrom: august20,
      targets: { ...firstTargets, fat: 80 },
    });

    const rows = db.select().from(nutritionTargets).all();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: 'first', fat: 80 });
  });

  it('rejects a negative target and writes nothing', () => {
    const { db } = createSqliteTestDb();
    expect(() =>
      saveTargets(db, {
        id: 'invalid',
        userId,
        effectiveFrom: august20,
        targets: { ...firstTargets, calories: -1 },
      })
    ).toThrow();

    expect(db.select().from(nutritionTargets).all()).toHaveLength(0);
  });
});
