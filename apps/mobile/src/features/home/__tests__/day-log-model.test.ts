import type {
  DayEntryReadModel,
  DayLogReadModel,
  DaySlotReadModel,
} from '@/db/queries/read-models';
import { logSlots } from '../day-log-model';

function entry(
  id: string,
  products: { name: string; grams: number; p: number; c: number; f: number }[],
  extra: Partial<DayEntryReadModel> = {}
): DayEntryReadModel {
  const rows = products.map((product, index) => ({
    id: `${id}-${index}`,
    entryId: id,
    productId: `product-${product.name}`,
    productRevision: 1,
    productName: product.name,
    amountGrams: product.grams,
    caloriesKcal: product.p * 4 + product.c * 4 + product.f * 9,
    proteinGrams: product.p,
    carbohydrateGrams: product.c,
    fatGrams: product.f,
    sortOrder: index,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  }));
  const totals = rows.reduce(
    (sum, row) => ({
      caloriesKcal: sum.caloriesKcal + row.caloriesKcal,
      proteinGrams: sum.proteinGrams + row.proteinGrams,
      carbohydrateGrams: sum.carbohydrateGrams + row.carbohydrateGrams,
      fatGrams: sum.fatGrams + row.fatGrams,
    }),
    { caloriesKcal: 0, proteinGrams: 0, carbohydrateGrams: 0, fatGrams: 0 }
  );
  return {
    id,
    userId: 'user',
    localDate: '2026-09-18',
    slot: 'breakfast',
    title: id,
    consumedAt: new Date('2026-09-18T08:10:00'),
    method: 'pick',
    sourceText: null,
    sourceImageUris: [],
    parseLogId: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
    ...extra,
    entryProducts: rows,
    totals,
  };
}

function slot(
  value: DaySlotReadModel['slot'],
  entries: DayEntryReadModel[]
): DaySlotReadModel {
  return {
    slot: value,
    entries,
    totals: entries.reduce(
      (sum, item) => ({
        caloriesKcal: sum.caloriesKcal + item.totals.caloriesKcal,
        proteinGrams: sum.proteinGrams + item.totals.proteinGrams,
        carbohydrateGrams:
          sum.carbohydrateGrams + item.totals.carbohydrateGrams,
        fatGrams: sum.fatGrams + item.totals.fatGrams,
      }),
      { caloriesKcal: 0, proteinGrams: 0, carbohydrateGrams: 0, fatGrams: 0 }
    ),
  };
}

const breakfast = slot('breakfast', [
  entry('Eggs and toast', [
    { name: 'Eggs', grams: 150, p: 21, c: 0, f: 4.5 },
    { name: 'Sourdough bread', grams: 90, p: 0, c: 45, f: 0 },
  ]),
]);
const lunch = slot('lunch', [
  entry('Rice', [{ name: 'Rice', grams: 180, p: 0, c: 54, f: 0 }], {
    method: 'parse',
    sourceText: 'rice',
  }),
]);

const dayLog: DayLogReadModel = {
  localDate: '2026-09-18',
  slots: [lunch, breakfast],
  totals: {
    caloriesKcal: breakfast.totals.caloriesKcal + lunch.totals.caloriesKcal,
    proteinGrams: 21,
    carbohydrateGrams: 99,
    fatGrams: 4.5,
  },
};

describe('day log model', () => {
  it('lists the slots in the order of the day log', () => {
    expect(logSlots(dayLog).map(slot => slot.label)).toEqual([
      'Lunch',
      'Breakfast',
    ]);
    expect(
      logSlots({ ...dayLog, slots: [breakfast, lunch] }).map(slot => slot.label)
    ).toEqual(['Breakfast', 'Lunch']);
  });

  it('gives each slot its kcal and macro totals, and one row per entry with its grams', () => {
    const twoEntries = slot('breakfast', [
      ...breakfast.entries,
      entry('Tea with milk', [
        { name: 'Tea with milk', grams: 150, p: 0, c: 2, f: 0 },
      ]),
    ]);
    const [daySlot] = logSlots({ ...dayLog, slots: [twoEntries] });

    expect(daySlot?.totals).toEqual({
      kcal: 312.5,
      protein: 21,
      carbohydrate: 47,
      fat: 4.5,
    });
    expect(daySlot?.entries).toEqual([
      {
        id: 'Eggs and toast',
        title: 'Eggs and toast',
        grams: 240,
        illustration: 'meal',
      },
      {
        id: 'Tea with milk',
        title: 'Tea with milk',
        grams: 150,
        illustration: 'coffee',
      },
    ]);
  });

  it('picks thumbnails from entry titles and places shared photos on the slot', () => {
    const breakfastPhoto = 'file:///breakfast.jpg';
    const coffeePhoto = 'file:///coffee.jpg';
    const entries = [
      entry('Greek yogurt bowl', [], { sourceImageUris: [breakfastPhoto] }),
      entry('Banana', [], { sourceImageUris: [breakfastPhoto] }),
      entry('Café con leche', [], { sourceImageUris: [coffeePhoto] }),
      entry('Orange juice', []),
      entry('Roasted almonds', []),
      entry('Yogurt smoothie', []),
    ];
    const [daySlot] = logSlots({
      ...dayLog,
      slots: [slot('breakfast', entries)],
    });

    expect(daySlot?.photoUri).toBe(breakfastPhoto);
    expect(
      daySlot?.entries.map(({ illustration, photoUri }) => [
        illustration,
        photoUri,
      ])
    ).toEqual([
      ['meal', undefined],
      ['fruit', undefined],
      ['coffee', coffeePhoto],
      ['drink', undefined],
      ['snack', undefined],
      ['drink', undefined],
    ]);
  });
});
