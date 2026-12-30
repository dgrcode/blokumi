import {
  lookupBarcode,
  searchOpenFoodFacts,
  toOpenFoodFactsProduct,
} from '../open-food-facts';

const cola = {
  code: '5449000000996',
  product_name: 'Coca-Cola Original',
  brands: 'COCA-COLA SERVICES SA/NV,Coca-Cola',
  product_quantity_unit: 'ml',
  nutriments: {
    'energy-kcal_100g': 42.4,
    proteins_100g: 0,
    carbohydrates_100g: 10.6,
    fat_100g: 0,
  },
};

function fetchReturning(status: number, body: unknown) {
  return jest.fn(async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  })) as unknown as typeof fetch;
}

describe('toOpenFoodFactsProduct', () => {
  it('maps the four values, the first brand and the sale unit', () => {
    expect(toOpenFoodFactsProduct(cola)).toEqual({
      code: '5449000000996',
      name: 'Coca-Cola Original',
      brand: 'COCA-COLA SERVICES SA/NV',
      nutritionPer100g: { calories: 42.4, protein: 0, carbs: 10.6, fat: 0 },
      soldInMilliliters: true,
    });
  });

  it('takes the first brand of a search hit array', () => {
    expect(
      toOpenFoodFactsProduct({ ...cola, brands: ['Continente'] })?.brand
    ).toBe('Continente');
  });

  it('converts kilojoules when kilocalories are missing', () => {
    const product = toOpenFoodFactsProduct({
      ...cola,
      nutriments: {
        'energy-kj_100g': 418.4,
        proteins_100g: 1,
        carbohydrates_100g: 2,
        fat_100g: 3,
      },
    });
    expect(product?.nutritionPer100g.calories).toBeCloseTo(100);
  });

  it('rejects a product that lacks one of the four values', () => {
    const { fat_100g: _, ...nutriments } = cola.nutriments;
    expect(toOpenFoodFactsProduct({ ...cola, nutriments })).toBeUndefined();
  });

  it('marks a product sold by weight as not in millilitres', () => {
    expect(
      toOpenFoodFactsProduct({ ...cola, product_quantity_unit: 'g' })
        ?.soldInMilliliters
    ).toBe(false);
  });
});

describe('lookupBarcode', () => {
  it('finds a complete product', async () => {
    const fetchImpl = fetchReturning(200, { status: 1, product: cola });
    await expect(lookupBarcode(cola.code, fetchImpl)).resolves.toMatchObject({
      status: 'found',
      product: { code: cola.code },
    });
  });

  it('reports a product without all four values as incomplete', async () => {
    const fetchImpl = fetchReturning(200, {
      status: 1,
      product: { ...cola, nutriments: {} },
    });
    await expect(lookupBarcode(cola.code, fetchImpl)).resolves.toEqual({
      status: 'incomplete',
      code: cola.code,
      name: 'Coca-Cola Original',
    });
  });

  it('reports an unknown barcode as not found, also on a 404', async () => {
    await expect(
      lookupBarcode('123', fetchReturning(200, { status: 0 }))
    ).resolves.toEqual({ status: 'not_found', code: '123' });
    await expect(
      lookupBarcode('123', fetchReturning(404, { status: 0 }))
    ).resolves.toEqual({ status: 'not_found', code: '123' });
  });

  it('throws on a server error', async () => {
    await expect(lookupBarcode('123', fetchReturning(503, {}))).rejects.toThrow(
      '503'
    );
  });
});

describe('searchOpenFoodFacts', () => {
  it('keeps only the complete hits', async () => {
    const fetchImpl = fetchReturning(200, {
      hits: [cola, { ...cola, code: '1', nutriments: {} }],
    });
    const products = await searchOpenFoodFacts('cola', fetchImpl);
    expect(products.map(product => product.code)).toEqual([cola.code]);
  });
});

describe('rounding', () => {
  it('rounds each value to one decimal', () => {
    const product = toOpenFoodFactsProduct({
      ...cola,
      nutriments: {
        'energy-kcal_100g': 54.347826086957,
        proteins_100g: 10.869565217391,
        carbohydrates_100g: 2.1739130434783,
        fat_100g: 0,
      },
    });
    expect(product?.nutritionPer100g).toEqual({
      calories: 54.3,
      protein: 10.9,
      carbs: 2.2,
      fat: 0,
    });
  });
});
