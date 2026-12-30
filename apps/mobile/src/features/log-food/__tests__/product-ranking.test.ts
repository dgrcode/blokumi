import type { ProductUse } from '@/db/queries/products';
import {
  buildProductUseStats,
  rankProductsByUse,
  timeOfDayWeight,
} from '../product-ranking';

const products = ['apple', 'bread', 'coffee', 'milk', 'oats'].map(id => ({
  id,
}));

function use(
  productId: string,
  entryId: string,
  localDate: string,
  hour = 8
): ProductUse {
  return {
    productId,
    entryId,
    localDate,
    slot: 'breakfast',
    consumedAt: new Date(2026, 9, 1, hour, 0),
  };
}

function rank(
  uses: ProductUse[],
  options: { withProductIds?: string[]; referenceMinute?: number } = {}
) {
  return rankProductsByUse(products, {
    stats: buildProductUseStats(uses),
    withProductIds: options.withProductIds ?? [],
    referenceMinute: options.referenceMinute ?? 8 * 60,
  }).map(product => product.id);
}

describe('timeOfDayWeight', () => {
  it('is 1 at the same time, 0.5 at 90 minutes, and close to 0 at four hours', () => {
    expect(timeOfDayWeight(480, 480)).toBe(1);
    expect(timeOfDayWeight(480 + 90, 480)).toBeCloseTo(0.5);
    expect(timeOfDayWeight(480 - 90, 480)).toBeCloseTo(0.5);
    expect(timeOfDayWeight(480 + 240, 480)).toBeLessThan(0.01);
  });

  it('measures the distance around midnight', () => {
    expect(timeOfDayWeight(23 * 60 + 30, 30)).toBeCloseTo(
      timeOfDayWeight(60, 0)
    );
  });
});

describe('rankProductsByUse', () => {
  it('keeps the input order when there are no uses', () => {
    expect(rank([])).toEqual(['apple', 'bread', 'coffee', 'milk', 'oats']);
  });

  it('puts the products used most near the reference time first', () => {
    const uses = [
      use('oats', 'e1', '2026-10-01', 8),
      use('oats', 'e2', '2026-10-02', 8),
      use('bread', 'e3', '2026-10-03', 20),
      use('bread', 'e4', '2026-10-04', 20),
      use('bread', 'e5', '2026-10-05', 20),
      use('milk', 'e6', '2026-10-06', 9),
    ];

    expect(rank(uses, { referenceMinute: 8 * 60 })).toEqual([
      'oats',
      'milk',
      'bread',
      'apple',
      'coffee',
    ]);
    expect(rank(uses, { referenceMinute: 20 * 60 })[0]).toBe('bread');
  });

  it('counts a product once per entry', () => {
    const uses = [
      use('milk', 'e1', '2026-10-01'),
      use('milk', 'e1', '2026-10-01'),
      use('milk', 'e1', '2026-10-01'),
      use('oats', 'e2', '2026-10-02'),
      use('oats', 'e3', '2026-10-03'),
    ];

    expect(rank(uses).slice(0, 2)).toEqual(['oats', 'milk']);
  });

  it('puts the products used with the selected ones first, and a shared entry above a shared slot', () => {
    const uses = [
      use('coffee', 'e1', '2026-10-01'),
      use('milk', 'e1', '2026-10-01'),
      use('coffee', 'e2', '2026-10-02'),
      use('bread', 'e3', '2026-10-02'),
      use('oats', 'e4', '2026-10-04'),
      use('oats', 'e5', '2026-10-05'),
      use('oats', 'e6', '2026-10-06'),
    ];

    expect(rank(uses, { withProductIds: ['coffee'] })).toEqual([
      'milk',
      'bread',
      'oats',
      'coffee',
      'apple',
    ]);
  });

  it('adds the shared use with each selected product', () => {
    const uses = [
      use('coffee', 'e1', '2026-10-01'),
      use('milk', 'e1', '2026-10-01'),
      use('bread', 'e2', '2026-10-02'),
      use('oats', 'e2', '2026-10-02'),
      use('coffee', 'e3', '2026-10-03'),
      use('oats', 'e3', '2026-10-03'),
    ];

    expect(
      rank(uses, { withProductIds: ['coffee', 'bread'] }).slice(0, 2)
    ).toEqual(['oats', 'milk']);
  });
});
