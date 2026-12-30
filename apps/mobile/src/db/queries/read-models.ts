import { and, asc, between, eq, inArray, sum } from 'drizzle-orm';
import { slotValues } from '@workspace/shared/schemas/nutrition';
import type {
  NutritionSnapshot,
  Slot,
} from '@workspace/shared/types/nutrition';
import {
  addNutrition,
  localDateRangeEnding,
  zeroNutrition,
} from '@workspace/shared/utils/nutrition';
import { entries, entryProducts } from '../schema';
import type { Entry, EntryProduct } from '../schema';
import type { NutritionDatabase } from './database';

export interface DayEntryReadModel extends Entry {
  entryProducts: EntryProduct[];
  totals: NutritionSnapshot;
}

/** The entries of one slot of the day. */
export interface DaySlotReadModel {
  slot: Slot;
  entries: DayEntryReadModel[];
  totals: NutritionSnapshot;
}

export interface DayLogReadModel {
  localDate: string;
  slots: DaySlotReadModel[];
  totals: NutritionSnapshot;
}

function totalsForProducts(products: EntryProduct[]): NutritionSnapshot {
  return products.reduce(
    (totals, product) =>
      addNutrition(totals, {
        caloriesKcal: product.caloriesKcal,
        proteinGrams: product.proteinGrams,
        carbohydrateGrams: product.carbohydrateGrams,
        fatGrams: product.fatGrams,
      }),
    zeroNutrition
  );
}

export function getDayLog(
  database: NutritionDatabase,
  input: { userId: string; localDate: string }
): DayLogReadModel {
  const entryRows = database
    .select()
    .from(entries)
    .where(
      and(
        eq(entries.userId, input.userId),
        eq(entries.localDate, input.localDate)
      )
    )
    .orderBy(asc(entries.consumedAt), asc(entries.createdAt))
    .all();
  const entryProductRows =
    entryRows.length === 0
      ? []
      : database
          .select()
          .from(entryProducts)
          .where(
            inArray(
              entryProducts.entryId,
              entryRows.map(entry => entry.id)
            )
          )
          .orderBy(asc(entryProducts.sortOrder), asc(entryProducts.createdAt))
          .all();

  const productsByEntry = new Map<string, EntryProduct[]>();
  for (const row of entryProductRows) {
    const existing = productsByEntry.get(row.entryId) ?? [];
    existing.push(row);
    productsByEntry.set(row.entryId, existing);
  }

  const entriesBySlot = new Map<Slot, DayEntryReadModel[]>();
  for (const entry of entryRows) {
    const rows = productsByEntry.get(entry.id) ?? [];
    const readEntry = {
      ...entry,
      entryProducts: rows,
      totals: totalsForProducts(rows),
    };
    const existing = entriesBySlot.get(entry.slot) ?? [];
    existing.push(readEntry);
    entriesBySlot.set(entry.slot, existing);
  }

  const readSlots = slotValues.flatMap(slot => {
    const slotEntries = entriesBySlot.get(slot);
    if (!slotEntries) return [];
    return {
      slot,
      entries: slotEntries,
      totals: slotEntries.reduce(
        (totals, entry) => addNutrition(totals, entry.totals),
        zeroNutrition
      ),
    };
  });

  return {
    localDate: input.localDate,
    slots: readSlots,
    totals: readSlots.reduce(
      (totals, slot) => addNutrition(totals, slot.totals),
      zeroNutrition
    ),
  };
}

interface DailyNutritionTotal extends NutritionSnapshot {
  localDate: string;
}

export interface SevenDayNutritionReadModel {
  days: DailyNutritionTotal[];
}

export function getLoggedDayNutrition(
  database: NutritionDatabase,
  input: { userId: string; startLocalDate: string; endLocalDate: string }
): Map<string, NutritionSnapshot> {
  const rows = database
    .select({
      localDate: entries.localDate,
      caloriesKcal: sum(entryProducts.caloriesKcal).mapWith(Number),
      proteinGrams: sum(entryProducts.proteinGrams).mapWith(Number),
      carbohydrateGrams: sum(entryProducts.carbohydrateGrams).mapWith(Number),
      fatGrams: sum(entryProducts.fatGrams).mapWith(Number),
    })
    .from(entryProducts)
    .innerJoin(entries, eq(entryProducts.entryId, entries.id))
    .where(
      and(
        eq(entries.userId, input.userId),
        between(entries.localDate, input.startLocalDate, input.endLocalDate)
      )
    )
    .groupBy(entries.localDate)
    .all();
  return new Map(rows.map(({ localDate, ...totals }) => [localDate, totals]));
}

export function getSevenDayNutrition(
  database: NutritionDatabase,
  input: { userId: string; endLocalDate: string }
): SevenDayNutritionReadModel {
  const dates = localDateRangeEnding(input.endLocalDate, 7);
  const totalsByDate = getLoggedDayNutrition(database, {
    ...input,
    startLocalDate: dates[0]!,
  });
  const days = dates.map(localDate => ({
    localDate,
    ...(totalsByDate.get(localDate) ?? zeroNutrition),
  }));

  return { days };
}
