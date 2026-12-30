import { eq } from 'drizzle-orm';
import type { Slot } from '@workspace/shared/types/nutrition';
import { localDateAsDate, previousLocalDate } from '@/lib/local-date';
import { db } from '@/db';
import { createEntryWithProducts } from '@/db/queries';
import { entries } from '@/db/schema';
import {
  usePendingEntries,
  type PendingEntry,
  type PendingEntryFailure,
} from '@/features/log-food/pending-entries-store';
import {
  ensureMockProducts,
  mockProductId,
  type Food,
  type FoodTable,
} from './mock-data';

/** The prefix of each row that a seed writes. The ids do not contain the user id. */
export const seedPrefix = 'mock-seed-';

/** Sample foods that the seed saves as unverified products, from a text parse. */
const unverifiedFoods = {
  granola: ['Granola bar', 471, 10, 64, 20],
  soup: ['Lentil soup', 72, 4.5, 11, 1.2],
  spread: ['Hazelnut spread', 539, 6.3, 57.5, 30.9],
} as const satisfies FoodTable;

function ensureSeedProducts(userId: string) {
  ensureMockProducts(userId, seedPrefix);
  ensureMockProducts(userId, seedPrefix, unverifiedFoods, 'parse');
}

type SeedEntry = {
  slot: Slot;
  hour: number;
  title: string;
  entryProducts: [Food, number][];
};

const basicEntries: SeedEntry[] = [
  {
    slot: 'breakfast',
    hour: 8,
    title: 'Eggs on toast',
    entryProducts: [
      ['egg', 120],
      ['toast', 80],
    ],
  },
  {
    slot: 'lunch',
    hour: 14,
    title: 'Chicken and rice bowl',
    entryProducts: [
      ['chicken', 180],
      ['rice', 220],
      ['oil', 10],
    ],
  },
];

function addEntries(
  userId: string,
  localDate: string,
  seedEntries: SeedEntry[]
) {
  for (const entry of seedEntries) {
    const entryId = `${seedPrefix}entry-${localDate}-${entry.slot}`;
    const existing = db
      .select({ id: entries.id })
      .from(entries)
      .where(eq(entries.id, entryId))
      .all();
    if (existing.length > 0) continue;

    const consumedAt = localDateAsDate(localDate);
    consumedAt.setHours(entry.hour, 0, 0, 0);
    createEntryWithProducts(db, {
      entry: {
        id: entryId,
        userId,
        localDate,
        slot: entry.slot,
        title: entry.title,
        consumedAt,
        method: 'pick',
      },
      entryProducts: entry.entryProducts.map(([food, grams], sortOrder) => ({
        id: `${entryId}-${sortOrder}`,
        productId: mockProductId(seedPrefix, food),
        amountGrams: grams,
        sortOrder,
      })),
    });
  }
}

/** The failed pending entries that `failedPendingEntries` adds, one for each cause. */
const failedPendingEntries: [PendingEntryFailure, string][] = [
  ['storage', 'Two eggs and toast'],
  ['network', 'Greek yogurt with honey'],
  ['other', 'Chicken salad'],
];

function addFailedPendingEntries(userId: string, today: string) {
  const entries: PendingEntry[] = failedPendingEntries.map(
    ([failure, text]) => ({
      id: `${seedPrefix}pending-${today}-${failure}`,
      userId,
      localDate: today,
      consumedAt: new Date(),
      slot: 'lunch',
      text,
      photos: [],
      status: 'error',
      failure,
    })
  );
  const ids = new Set(entries.map(entry => entry.id));
  usePendingEntries.setState(state => ({
    entries: [...state.entries.filter(entry => !ids.has(entry.id)), ...entries],
  }));
}

/**
 * Development only. Fixed datasets. Each fixture adds only the rows that are
 * missing, so a second run changes nothing.
 *
 * - `products`: the sample products, with no entries. Three of them are
 *   unverified.
 * - `basic`: the sample products, and a breakfast and a lunch on `today`.
 * - `week`: the sample products, and the entries of `basic` on each of the 7
 *   days before `today`.
 * - `failedPendingEntries`: three failed pending entries at lunch on `today`, one for each
 *   cause.
 */
export const fixtures = {
  products: (userId: string) => {
    ensureSeedProducts(userId);
  },
  basic: (userId: string, today: string) => {
    ensureSeedProducts(userId);
    addEntries(userId, today, basicEntries);
  },
  week: (userId: string, today: string) => {
    ensureSeedProducts(userId);
    let day = today;
    for (let count = 0; count < 7; count++) {
      day = previousLocalDate(day);
      addEntries(userId, day, basicEntries);
    }
  },
  failedPendingEntries: (userId: string, today: string) => {
    addFailedPendingEntries(userId, today);
  },
} satisfies Record<string, (userId: string, today: string) => void>;

type FixtureName = keyof typeof fixtures;

export function isFixtureName(value: unknown): value is FixtureName {
  return typeof value === 'string' && Object.hasOwn(fixtures, value);
}
