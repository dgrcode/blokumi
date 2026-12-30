import type { ResolvedParseResult } from '@workspace/shared/types/parse';
import { createSqliteTestDb } from '@/db/__tests__/helpers/sqlite-test-db';
import type { NutritionDatabase } from '@/db/queries';
import {
  archiveProduct,
  createProduct,
  searchProducts,
} from '@/db/queries/products';
import { getDayLog } from '@/db/queries/read-models';
import {
  candidateSearchTerms,
  logParsedEntry,
  maxParseCandidates,
  parseCandidateFromRow,
  selectParseCandidates,
} from '../parse';

const userId = 'user-parse';

function addProduct(
  db: NutritionDatabase,
  id: string,
  name: string,
  calories = 100
) {
  return createProduct(
    db,
    {
      id,
      userId,
      name,
      caloriesKcalPer100g: calories,
      proteinGramsPer100g: 1,
      carbohydrateGramsPer100g: 2,
      fatGramsPer100g: 3,
      method: 'manual',
    },
    { id: `event-${id}` }
  );
}

function resultWith(
  overrides: Partial<ResolvedParseResult> = {}
): ResolvedParseResult {
  return {
    title: 'Yogurt and honey',
    summary: 'A bowl of Greek yogurt with a spoon of honey',
    slot: 'breakfast',
    isBestGuess: false,
    entryProducts: [
      {
        product: { kind: 'saved', productId: 'product-yogurt' },
        amountGrams: 150,
        confidence: 0.9,
      },
    ],
    ...overrides,
  };
}

describe('candidateSearchTerms', () => {
  it('keeps the distinct words that can match a product name', () => {
    expect(candidateSearchTerms('Toast with olive oil and toast')).toEqual([
      'toast',
      'with',
      'olive',
      'oil',
      'and',
    ]);
  });

  it('drops words too short to match, and handles no text', () => {
    expect(candidateSearchTerms('a 2 eggs')).toEqual(['eggs']);
    expect(candidateSearchTerms(undefined)).toEqual([]);
  });
});

describe('selectParseCandidates', () => {
  it('maps a product row to the shape the model reads', () => {
    const { db } = createSqliteTestDb();
    const product = addProduct(db, 'product-yogurt', 'Greek yogurt', 97);

    expect(parseCandidateFromRow(product)).toEqual({
      id: 'product-yogurt',
      name: 'Greek yogurt',
      brand: null,
      tags: [],
      nutritionPer100g: {
        caloriesKcal: 97,
        proteinGrams: 1,
        carbohydrateGrams: 2,
        fatGrams: 3,
      },
    });
  });

  it('offers the products the description names before the rest', () => {
    const { db } = createSqliteTestDb();
    for (let index = 0; index < maxParseCandidates + 10; index += 1) {
      addProduct(db, `product-${index}`, `Zzz filler ${index}`);
    }
    addProduct(db, 'product-yogurt', 'Greek yogurt');

    const candidates = selectParseCandidates(db, {
      userId,
      text: 'a bowl of yogurt',
    });

    expect(candidates).toHaveLength(maxParseCandidates);
    expect(candidates[0]?.id).toBe('product-yogurt');
  });

  it('offers the library when the description names nothing', () => {
    const { db } = createSqliteTestDb();
    addProduct(db, 'product-yogurt', 'Greek yogurt');

    const candidates = selectParseCandidates(db, {
      userId,
      text: 'something nobody saved',
    });

    expect(candidates.map(candidate => candidate.id)).toEqual([
      'product-yogurt',
    ]);
  });

  it('offers nothing of another user’s library', () => {
    const { db } = createSqliteTestDb();
    createProduct(
      db,
      {
        id: 'product-theirs',
        userId: 'someone-else',
        name: 'Greek yogurt',
        caloriesKcalPer100g: 97,
        proteinGramsPer100g: 1,
        carbohydrateGramsPer100g: 2,
        fatGramsPer100g: 3,
        method: 'manual',
      },
      { id: 'event-2' }
    );

    expect(selectParseCandidates(db, { userId, text: 'yogurt' })).toEqual([]);
  });
});

describe('logParsedEntry', () => {
  const consumedAt = new Date('2026-09-20T08:10:00.000Z');

  function sequentialIds(prefix: string) {
    let next = 0;
    return () => {
      next += 1;
      return `${prefix}-${next}`;
    };
  }

  it('fails and writes nothing when a matched product is archived', () => {
    const { db } = createSqliteTestDb();
    addProduct(db, 'product-yogurt', 'Greek yogurt', 97);
    archiveProduct(db, { id: 'product-yogurt', userId });
    const result = resultWith({
      entryProducts: [
        ...resultWith().entryProducts,
        {
          product: {
            kind: 'new',
            name: 'Honey',
            nutritionPer100g: {
              caloriesKcal: 304,
              proteinGrams: 0.3,
              carbohydrateGrams: 82,
              fatGrams: 0,
            },
          },
          amountGrams: 20,
          confidence: 0.8,
        },
      ],
    });

    expect(() =>
      logParsedEntry(
        db,
        {
          userId,
          localDate: '2026-09-20',
          consumedAt,
          sourceText: 'yogurt with honey',
          sourceImageUris: [],
          parseLogId: 'log-1',
          result,
        },
        sequentialIds('id')
      )
    ).toThrow('Products are missing or archived: product-yogurt');

    expect(searchProducts(db, { userId, query: 'honey' })).toEqual([]);
    const day = getDayLog(db, { userId, localDate: '2026-09-20' });
    expect(day.slots.flatMap(slot => slot.entries)).toEqual([]);
  });

  it('writes the parse metadata that ties the entry to its log row', () => {
    const { db } = createSqliteTestDb();
    addProduct(db, 'product-yogurt', 'Greek yogurt', 97);

    const saved = logParsedEntry(
      db,
      {
        userId,
        localDate: '2026-09-20',
        consumedAt,
        sourceText: 'a bowl of greek yogurt',
        sourceImageUris: [],
        parseLogId: 'log-1',
        result: resultWith(),
      },
      sequentialIds('id')
    );

    expect(saved.entry).toMatchObject({
      title: 'Yogurt and honey',
      method: 'parse',
      sourceText: 'a bowl of greek yogurt',
      parseLogId: 'log-1',
    });
    expect(saved.entryProducts[0]).toMatchObject({
      productId: 'product-yogurt',
      amountGrams: 150,
      caloriesKcal: 145.5,
    });
  });

  it('saves an unmatched product as unverified and logs it in one entry', () => {
    const { db } = createSqliteTestDb();
    addProduct(db, 'product-yogurt', 'Greek yogurt', 97);

    const saved = logParsedEntry(
      db,
      {
        userId,
        localDate: '2026-09-20',
        consumedAt,
        sourceText: null,
        sourceImageUris: ['file:///photo.jpg'],
        parseLogId: 'log-2',
        result: resultWith({
          entryProducts: [
            {
              product: { kind: 'saved', productId: 'product-yogurt' },
              amountGrams: 150,
              confidence: 0.9,
            },
            {
              product: {
                kind: 'new',
                name: 'Honey',
                brand: null,
                tags: ['miel', ' Miél ', ''],
                nutritionPer100g: {
                  caloriesKcal: 304,
                  proteinGrams: 0.3,
                  carbohydrateGrams: 82,
                  fatGrams: 0,
                },
              },
              amountGrams: 20,
              confidence: 0.6,
            },
          ],
        }),
      },
      sequentialIds('id')
    );

    expect(saved.entryProducts).toHaveLength(2);

    const day = getDayLog(db, { userId, localDate: '2026-09-20' });
    const logged = day.slots[0]?.entries[0];
    expect(
      logged?.entryProducts.map(entryProduct => entryProduct.productName)
    ).toEqual(['Greek yogurt', 'Honey']);

    const honey = searchProducts(db, { userId, query: 'honey' });
    expect(honey[0]).toMatchObject({
      name: 'Honey',
      method: 'parse',
      labelConfirmedAt: null,
      tags: ['miel'],
    });
  });

  it('leaves the library untouched when the entry cannot be written', () => {
    const { db } = createSqliteTestDb();

    expect(() =>
      logParsedEntry(
        db,
        {
          userId,
          localDate: '2026-09-20',
          consumedAt,
          sourceText: 'honey on missing toast',
          sourceImageUris: [],
          parseLogId: 'log-4',
          result: resultWith({
            entryProducts: [
              {
                product: { kind: 'saved', productId: 'product-missing' },
                amountGrams: 30,
                confidence: 0.5,
              },
              {
                product: {
                  kind: 'new',
                  name: 'Honey',
                  nutritionPer100g: {
                    caloriesKcal: 304,
                    proteinGrams: 0.3,
                    carbohydrateGrams: 82,
                    fatGrams: 0,
                  },
                },
                amountGrams: 20,
                confidence: 0.6,
              },
            ],
          }),
        },
        sequentialIds('id')
      )
    ).toThrow('product-missing');

    expect(selectParseCandidates(db, { userId, text: 'honey' })).toEqual([]);
  });
});
