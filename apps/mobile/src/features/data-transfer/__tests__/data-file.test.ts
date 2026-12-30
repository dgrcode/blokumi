import { createSqliteTestDb } from '@/db/__tests__/helpers/sqlite-test-db';
import {
  selectAccountRecords,
  type AccountRecords,
} from '@/db/queries/account-records';
import {
  entries,
  entryProducts,
  nutritionTargets,
  productEvents,
  products,
} from '@/db/schema';
import {
  collectData,
  importData,
  parseDataFile,
  recordTotals,
  serializeDataFile,
} from '../data-file';

const mockWritten = new Map<string, string>();

jest.mock('expo-file-system', () => ({
  File: class {
    uri: string;
    constructor(uri: string) {
      this.uri = uri;
    }
    get name() {
      return this.uri.split('/').at(-1);
    }
  },
}));
jest.mock('@/features/log-food/parse-photo', () => ({
  readEntryPhoto: async (uri: string) => {
    if (uri.endsWith('gone.jpg')) throw new Error('No file');
    return `photo of ${uri}`;
  },
  writeEntryPhoto: (name: string, base64: string) => {
    mockWritten.set(name, base64);
    return `file:///target/entry-photos/${name}`;
  },
}));

type TestDb = ReturnType<typeof createSqliteTestDb>['db'];

const userId = 'user-1';
const day = new Date('2026-12-01T12:34:56.789Z');
const later = new Date('2026-12-20T08:00:00.000Z');

function addProduct(db: TestDb, id: string, owner = userId) {
  db.insert(products)
    .values({
      id,
      userId: owner,
      name: `Name of ${id}`,
      brand: 'Brand',
      tags: ['tag', 'etiqueta'],
      caloriesKcalPer100g: 241.5,
      proteinGramsPer100g: 30,
      carbohydrateGramsPer100g: 0.5,
      fatGramsPer100g: 13,
      revision: 2,
      method: 'parse',
      labelConfirmedAt: day,
      createdAt: day,
      updatedAt: later,
      archivedAt: id === 'archived' ? later : null,
    })
    .run();
  db.insert(productEvents)
    .values({
      id: `event-${id}`,
      productId: id,
      action: 'created',
      revision: 1,
      occurredAt: day,
    })
    .run();
}

function addEntry(
  db: TestDb,
  id: string,
  productId: string,
  sourceImageUris: string[] = [],
  owner = userId
) {
  db.insert(entries)
    .values({
      id,
      userId: owner,
      localDate: '2026-12-01',
      slot: 'lunch',
      title: `Title of ${id}`,
      consumedAt: day,
      method: 'parse',
      sourceImageUris,
      parseLogId: 'parse-log',
      createdAt: day,
      updatedAt: day,
    })
    .run();
  db.insert(entryProducts)
    .values({
      id: `${id}-row`,
      entryId: id,
      productId,
      productRevision: 2,
      productName: `Name of ${productId}`,
      amountGrams: 40,
      caloriesKcal: 96.6,
      proteinGrams: 12,
      carbohydrateGrams: 0.2,
      fatGrams: 5.2,
      sortOrder: 0,
      createdAt: day,
      updatedAt: day,
    })
    .run();
}

function addTargets(db: TestDb, id: string, effectiveFrom: Date) {
  db.insert(nutritionTargets)
    .values({
      id,
      userId,
      effectiveFrom,
      calories: 2000,
      protein: 150,
      carbohydrate: 200,
      fat: 66.5,
      createdAt: day,
    })
    .run();
}

function sourceDatabase() {
  const { db } = createSqliteTestDb();
  addProduct(db, 'ham');
  addProduct(db, 'archived');
  addEntry(db, 'with-photo', 'ham', ['file:///source/entry-photos/a.jpg']);
  addEntry(db, 'plain', 'archived');
  addTargets(db, 'targets-1', day);
  addTargets(db, 'targets-2', later);
  return db;
}

async function exportText(db: TestDb) {
  const { data } = await collectData(db, userId, later);
  return serializeDataFile(data);
}

function importText(db: TestDb, text: string, owner = userId): AccountRecords {
  return importData(db, owner, parseDataFile(text));
}

beforeEach(() => mockWritten.clear());

describe('export and import', () => {
  it('copies all the records to an empty database, with new photo paths', async () => {
    const source = sourceDatabase();
    const { db } = createSqliteTestDb();

    importText(db, await exportText(source));

    const expected = selectAccountRecords(source, userId);
    expect(selectAccountRecords(db, userId)).toEqual({
      ...expected,
      entries: expected.entries.map(entry =>
        entry.id === 'with-photo'
          ? {
              ...entry,
              sourceImageUris: ['file:///target/entry-photos/a.jpg'],
            }
          : entry
      ),
    });
    expect(mockWritten).toEqual(
      new Map([['a.jpg', 'photo of file:///source/entry-photos/a.jpg']])
    );
  });

  it('gives the records to the account that imports them', async () => {
    const { db } = createSqliteTestDb();

    importText(db, await exportText(sourceDatabase()), 'user-2');

    expect(selectAccountRecords(db, userId).entries).toEqual([]);
    expect(selectAccountRecords(db, 'user-2').entries).toHaveLength(2);
  });

  it('exports only the records of the account', async () => {
    const source = sourceDatabase();
    addProduct(source, 'other-product', 'user-2');
    addEntry(source, 'other-entry', 'other-product', [], 'user-2');

    const text = await exportText(source);

    expect(text).not.toContain('other-');
    expect(text).not.toContain('user-1');
  });

  it('leaves out a photo that it cannot read, and keeps the entry', async () => {
    const source = sourceDatabase();
    addEntry(source, 'photo-gone', 'ham', ['file:///source/gone.jpg']);

    const { data, unreadPhotos } = await collectData(source, userId, later);

    expect(unreadPhotos).toBe(1);
    expect(
      data.records.entries.find(entry => entry.id === 'photo-gone')
    ).toMatchObject({ sourceImageUris: [] });
  });
});

describe('an import into a database with records', () => {
  it('adds nothing the second time', async () => {
    const text = await exportText(sourceDatabase());
    const { db } = createSqliteTestDb();
    importText(db, text);
    const before = selectAccountRecords(db, userId);

    const added = importText(db, text);

    expect(recordTotals(added)).toBe('0 products, 0 meals and 0 targets');
    expect(selectAccountRecords(db, userId)).toEqual(before);
  });

  it('keeps the records that only the database has', async () => {
    const { db } = createSqliteTestDb();
    addProduct(db, 'local-product');
    addEntry(db, 'local-entry', 'local-product');

    importText(db, await exportText(sourceDatabase()));

    const ids = selectAccountRecords(db, userId).entries.map(row => row.id);
    expect(ids.sort()).toEqual(['local-entry', 'plain', 'with-photo']);
  });

  it('keeps the changes of the database, and a removed entry product stays removed', async () => {
    const source = sourceDatabase();
    const text = await exportText(source);
    source.update(entries).set({ title: 'Changed' }).run();
    source.delete(entryProducts).run();
    const before = selectAccountRecords(source, userId);

    importText(source, text);

    expect(selectAccountRecords(source, userId)).toEqual(before);
  });

  it('brings back a deleted entry with its entry products', async () => {
    const source = sourceDatabase();
    const text = await exportText(source);
    const before = selectAccountRecords(source, userId);
    source.delete(entryProducts).run();
    source.delete(entries).run();

    const added = importText(source, text);

    expect(added.entries).toHaveLength(2);
    expect(selectAccountRecords(source, userId).entryProducts).toEqual(
      before.entryProducts
    );
  });

  it('keeps the targets of the database that start at the same time', async () => {
    const { db } = createSqliteTestDb();
    addTargets(db, 'local-targets', day);

    const added = importText(db, await exportText(sourceDatabase()));

    expect(added.nutritionTargets.map(row => row.id)).toEqual(['targets-2']);
  });

  it('adds no record when one of them is not valid', async () => {
    const { db } = createSqliteTestDb();
    const file = JSON.parse(await exportText(sourceDatabase()));
    file.records.entryProducts[1].amountGrams = -1;

    expect(() => importText(db, JSON.stringify(file))).toThrow();

    expect(selectAccountRecords(db, userId)).toEqual({
      products: [],
      productEvents: [],
      entries: [],
      entryProducts: [],
      nutritionTargets: [],
    });
  });
});

describe('parseDataFile', () => {
  it('rejects a text that is not a data file', () => {
    expect(() => parseDataFile('not json')).toThrow();
    expect(() => parseDataFile('{}')).toThrow();
  });

  it('rejects another version, and a photo name with a path', async () => {
    const file = JSON.parse(await exportText(sourceDatabase()));

    expect(() =>
      parseDataFile(JSON.stringify({ ...file, version: 2 }))
    ).toThrow();
    expect(() =>
      parseDataFile(JSON.stringify({ ...file, photos: { '../a.jpg': '' } }))
    ).toThrow();
  });
});
