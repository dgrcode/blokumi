import type { Product, ProductEvent } from '@/db/schema';
import {
  calorieShares,
  formatEventDate,
  formatProductTags,
  needsVerification,
  parseProductTags,
  productEventLabel,
  tagsAfterRename,
} from '../product-view';

function product(overrides: Partial<Product>): Product {
  return {
    id: 'product',
    userId: 'user',
    name: 'Serrano ham',
    brand: null,
    barcode: null,
    ingredients: null,
    tags: [],
    caloriesKcalPer100g: 241,
    proteinGramsPer100g: 30,
    carbohydrateGramsPer100g: 0.5,
    fatGramsPer100g: 13,
    revision: 1,
    method: 'manual',
    labelConfirmedAt: null,
    createdAt: new Date(2026, 8, 12, 9, 14),
    updatedAt: new Date(2026, 8, 12, 9, 14),
    archivedAt: null,
    ...overrides,
  };
}

const mine = product({ id: 'mine' });
const parsed = product({ id: 'parsed', method: 'parse' });

describe('product view', () => {
  it('needs a check only until the user verifies a product they did not add', () => {
    expect(needsVerification(mine)).toBe(false);
    expect(needsVerification(parsed)).toBe(true);
    expect(needsVerification({ ...parsed, labelConfirmedAt: new Date() })).toBe(
      false
    );
  });

  it('labels history events with the action and the method', () => {
    const event = (overrides: Partial<ProductEvent>): ProductEvent => ({
      id: 'event',
      productId: 'product',
      action: 'created',
      sourceText: null,
      method: 'manual',
      revision: 1,
      occurredAt: new Date(2026, 8, 12, 9, 14),
      ...overrides,
    });
    expect(productEventLabel(event({}))).toBe('Created');
    expect(productEventLabel(event({ method: 'parse' }))).toBe(
      'Added by Blokumi agent'
    );
    expect(productEventLabel(event({ action: 'updated', revision: 3 }))).toBe(
      'Edited'
    );
    expect(productEventLabel(event({ action: 'verified' }))).toBe('Verified');
    expect(productEventLabel(event({ action: 'merged' }))).toBe(
      'Merged with a duplicate'
    );
  });

  it('labels the method of a scan and a manual update that verifies', () => {
    const at = new Date(2026, 8, 12, 9, 14);
    const event = (overrides: Partial<ProductEvent>): ProductEvent => ({
      id: 'event',
      productId: 'product',
      action: 'verified',
      sourceText: null,
      method: 'manual',
      revision: 2,
      occurredAt: at,
      ...overrides,
    });
    const scanUpdate = event({ action: 'updated', method: 'barcode_scan' });
    expect(productEventLabel(scanUpdate)).toBe('Edited from a barcode');
    expect(
      productEventLabel(event({ method: 'barcode_scan' }), scanUpdate)
    ).toBe('Verified with a barcode');
    expect(productEventLabel(event({}), event({ action: 'updated' }))).toBe(
      'Verified when edited'
    );
    expect(
      productEventLabel(
        event({ occurredAt: new Date(2026, 8, 13) }),
        event({ action: 'updated' })
      )
    ).toBe('Verified');
  });
});

describe('product tags', () => {
  it('reads comma-separated tags without blanks or repeats', () => {
    expect(parseProductTags(' leche, milk,, Leché ,')).toEqual([
      'leche',
      'milk',
    ]);
    expect(parseProductTags('  ')).toEqual([]);
  });

  it('writes tags back as the text of the form', () => {
    expect(formatProductTags(['leche', 'milk'])).toBe('leche, milk');
  });

  it('keeps the old name as a tag after a rename', () => {
    expect(tagsAfterRename(['leche'], 'Milk', 'Leite')).toEqual([
      'leche',
      'Milk',
    ]);
  });

  it('adds no tag for a blank name or a change of case or accents', () => {
    expect(tagsAfterRename([], '  ', 'Leite')).toEqual([]);
    expect(tagsAfterRename([], 'jamon', 'Jamón')).toEqual([]);
    expect(tagsAfterRename(['milk'], 'MILK', 'Leite')).toEqual(['milk']);
  });

  it('shows event dates relative to now', () => {
    const now = new Date(2026, 10, 30, 15, 0);

    expect(formatEventDate(new Date(2026, 10, 30, 9, 5), now)).toBe('09:05');
    expect(formatEventDate(new Date(2026, 10, 29, 23, 59), now)).toBe(
      'Yesterday'
    );
    expect(formatEventDate(new Date(2026, 10, 24, 12, 0), now)).toBe('Tuesday');
    expect(formatEventDate(new Date(2026, 10, 23, 12, 0), now)).toBe('Nov 23');
    expect(formatEventDate(new Date(2025, 10, 20, 12, 0), now)).toBe(
      'Nov 20, 2025'
    );
  });
});

describe('calorieShares', () => {
  it('splits the calories of the macros, not the grams', () => {
    const shares = calorieShares({ protein: 21, carbohydrate: 0, fat: 13 });
    expect(shares.protein).toBeCloseTo(84 / 201);
    expect(shares.carbohydrate).toBe(0);
    expect(shares.fat).toBeCloseTo(117 / 201);
  });

  it('gives no share when the macros have no calories', () => {
    expect(calorieShares({ protein: 0, carbohydrate: 0, fat: 0 })).toEqual({
      protein: 0,
      carbohydrate: 0,
      fat: 0,
    });
  });
});
