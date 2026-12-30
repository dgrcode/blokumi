import { createProduct } from '@/db/queries/products';
import type { Product } from '@/db/schema';
import { createManualProduct, scannedProductPatch } from '../repository';

jest.mock('@/db', () => ({ db: {} }));
jest.mock('@/db/queries/products', () => ({ createProduct: jest.fn() }));
jest.mock('@/lib/id', () => ({ generateId: () => 'id' }));

const current = {
  id: 'product',
  name: 'Claras',
  brand: null,
  barcode: null,
  tags: [] as string[],
  caloriesKcalPer100g: 43,
  proteinGramsPer100g: 10,
  carbohydrateGramsPer100g: 0.5,
  fatGramsPer100g: 0.5,
} as Product;

const scanned = {
  code: '8437004036988',
  name: 'Claras de huevo',
  brand: 'Hacendado',
  nutritionPer100g: { calories: 43, protein: 11, carbs: 0.5, fat: 0.5 },
  soldInMilliliters: false,
};

describe('scannedProductPatch', () => {
  const scan = { product: scanned, method: 'barcode_scan' } as const;

  it('replaces the changed name, brand, nutrition and barcode', () => {
    expect(scannedProductPatch(current, scan)).toEqual({
      name: 'Claras de huevo',
      brand: 'Hacendado',
      proteinGramsPer100g: 11,
      barcode: scanned.code,
      tags: ['Claras'],
    });
  });

  it('keeps the saved brand when Open Food Facts has none', () => {
    const patch = scannedProductPatch(
      { ...current, brand: 'Mercadona' },
      { ...scan, product: { ...scanned, brand: null } }
    );
    expect(patch).not.toHaveProperty('brand');
  });

  it('is empty when the product already has the scanned values', () => {
    expect(
      scannedProductPatch(
        {
          ...current,
          name: scanned.name,
          brand: scanned.brand,
          proteinGramsPer100g: 11,
          barcode: scanned.code,
        },
        scan
      )
    ).toEqual({});
  });
});

describe('createManualProduct', () => {
  const scan = { product: scanned, method: 'barcode_scan' } as const;
  const values = {
    name: scanned.name,
    brand: 'Hacendado',
    ingredients: '',
    tags: [],
    ...scanned.nutritionPer100g,
  };
  const create = jest.mocked(createProduct);

  beforeEach(() => {
    create.mockReset();
    create.mockReturnValue({
      ...current,
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    });
  });

  it('verifies when the values equal the scan', () => {
    createManualProduct('user', values, scan);
    const [, input, event] = create.mock.calls[0]!;
    expect(input).toMatchObject({
      barcode: scanned.code,
      method: 'manual',
    });
    expect(event.verify).toEqual({ eventId: 'id', method: 'barcode_scan' });
  });

  it('keeps only the barcode when the user changed the scanned values', () => {
    createManualProduct('user', { ...values, protein: 12 }, scan);
    const [, input, event] = create.mock.calls[0]!;
    expect(input).toMatchObject({ barcode: scanned.code });
    expect(event.verify).toBeUndefined();
  });

  it('has no barcode and no verification without a scan', () => {
    createManualProduct('user', values);
    const [, input, event] = create.mock.calls[0]!;
    expect(input).toMatchObject({ barcode: null });
    expect(event.verify).toBeUndefined();
  });
});
