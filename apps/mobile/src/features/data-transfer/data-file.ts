import { getTableColumns, type Table } from 'drizzle-orm';
import { File } from 'expo-file-system';
import { z } from 'zod';
import {
  insertAccountRecords,
  selectAccountRecords,
  selectMissingRecords,
  type AccountRecords,
} from '@/db/queries/account-records';
import type { NutritionDatabase } from '@/db/queries/database';
import {
  entries,
  entryProducts,
  nutritionTargets,
  productEvents,
  products,
} from '@/db/schema';
import {
  readEntryPhoto,
  writeEntryPhoto,
} from '@/features/log-food/parse-photo';

const rowSchema = z.record(z.string(), z.unknown());

/**
 * The content of a data file. It does not check the columns of the rows, except
 * `sourceImageUris`.
 */
const dataFileSchema = z.object({
  format: z.literal('food-log'),
  version: z.literal(1),
  exportedAt: z.coerce.date(),
  records: z.object({
    products: z.array(rowSchema),
    productEvents: z.array(rowSchema),
    /** `sourceImageUris` holds the names of the photos in `photos`. */
    entries: z.array(z.looseObject({ sourceImageUris: z.array(z.string()) })),
    entryProducts: z.array(rowSchema),
    nutritionTargets: z.array(rowSchema),
  }),
  /** The photos of the entries as base64 JPEGs, by file name. */
  photos: z.record(z.string().regex(/^[^/\\]+$/), z.string()),
});

/** The data of an account, as a data file holds it. */
export interface DataFile {
  exportedAt: Date;
  /** In `entries`, `sourceImageUris` holds the names of the photos in `photos`. */
  records: AccountRecords;
  photos: Record<string, string>;
}

/** Collects the data of an account, and counts the photos that it cannot read. */
export async function collectData(
  database: NutritionDatabase,
  userId: string,
  exportedAt: Date
): Promise<{ data: DataFile; unreadPhotos: number }> {
  const records = selectAccountRecords(database, userId);
  const uris = new Set(records.entries.flatMap(entry => entry.sourceImageUris));
  const photos: DataFile['photos'] = {};
  let unreadPhotos = 0;
  for (const uri of uris) {
    try {
      photos[new File(uri).name] = await readEntryPhoto(uri);
    } catch {
      unreadPhotos += 1;
    }
  }

  return {
    data: {
      exportedAt,
      records: {
        ...records,
        entries: records.entries.map(entry => ({
          ...entry,
          sourceImageUris: entry.sourceImageUris
            .map(uri => new File(uri).name)
            .filter(name => name in photos),
        })),
      },
      photos,
    },
    unreadPhotos,
  };
}

export function serializeDataFile(data: DataFile): string {
  return JSON.stringify({ format: 'food-log', version: 1, ...data });
}

/** Turns the date columns of the rows of a table from JSON into dates. */
function withDates(table: Table, rows: Record<string, unknown>[]) {
  const dateKeys = Object.entries(getTableColumns(table))
    .filter(([, column]) => column.dataType === 'date')
    .map(([key]) => key);
  return rows.map(row => {
    const copy = { ...row };
    for (const key of dateKeys) {
      if (typeof copy[key] === 'string') copy[key] = new Date(copy[key]);
    }
    return copy;
  });
}

/** Reads the text of a data file. Throws when the text is not a data file of this version. */
export function parseDataFile(text: string): DataFile {
  const { exportedAt, records, photos } = dataFileSchema.parse(
    JSON.parse(text)
  );
  return {
    exportedAt,
    records: {
      products: withDates(products, records.products),
      productEvents: withDates(productEvents, records.productEvents),
      entries: withDates(entries, records.entries),
      entryProducts: withDates(entryProducts, records.entryProducts),
      nutritionTargets: withDates(nutritionTargets, records.nutritionTargets),
    } as unknown as AccountRecords,
    photos,
  };
}

/**
 * Adds the records of a data file that the database does not have, with their
 * photos. It does not change or delete a record. Adds no record when one of
 * them fails. Returns the records that it added.
 */
export function importData(
  database: NutritionDatabase,
  userId: string,
  { records, photos }: DataFile
): AccountRecords {
  const missing = selectMissingRecords(database, userId, records);
  const added = {
    ...missing,
    entries: missing.entries.map(entry => ({
      ...entry,
      sourceImageUris: entry.sourceImageUris.flatMap(name => {
        const photo = photos[name];
        return photo ? [writeEntryPhoto(name, photo)] : [];
      }),
    })),
  };
  insertAccountRecords(database, userId, added);
  return added;
}

/** The totals of the records for the user, for example "2 products, 1 meal and 1 target". */
export function recordTotals(records: AccountRecords): string {
  const count = (total: number, noun: string) =>
    `${total} ${noun}${total === 1 ? '' : 's'}`;
  return `${count(records.products.length, 'product')}, ${count(records.entries.length, 'meal')} and ${count(records.nutritionTargets.length, 'target')}`;
}

export function hasRecords(records: AccountRecords): boolean {
  return Object.values(records).some(rows => rows.length > 0);
}
