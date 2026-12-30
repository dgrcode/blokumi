import { APP_CONTACT_EMAIL, APP_NAME } from '@workspace/shared/constants';
import type { NutritionPer100g } from './types';

/** Open Food Facts asks every client to name itself in the User-Agent. */
const userAgent = `${APP_NAME}/1.0 (${APP_CONTACT_EMAIL})`;

const productFields = [
  'code',
  'product_name',
  'brands',
  'product_quantity_unit',
  'nutriments',
].join(',');

const kilojoulesPerKilocalorie = 4.184;

/**
 * A product from Open Food Facts that has all four values per 100 g, rounded
 * to one decimal.
 */
export interface OpenFoodFactsProduct {
  code: string;
  name: string;
  brand: string | null;
  nutritionPer100g: NutritionPer100g;
  /**
   * True when the package is sold in millilitres. The label, and so the
   * values, can then be per 100 ml.
   */
  soldInMilliliters: boolean;
}

/**
 * The result of a barcode lookup. `incomplete` is a product that Open Food
 * Facts knows but that lacks at least one of the four values.
 */
type BarcodeLookup =
  | { status: 'found'; product: OpenFoodFactsProduct }
  | { status: 'incomplete'; code: string; name: string | null }
  | { status: 'not_found'; code: string };

interface RawProduct {
  code?: unknown;
  product_name?: unknown;
  brands?: unknown;
  product_quantity_unit?: unknown;
  nutriments?: Record<string, unknown>;
}

type Fetch = typeof fetch;

function finiteNumber(value: unknown): number | undefined {
  const number = typeof value === 'string' ? Number(value) : value;
  return typeof number === 'number' && Number.isFinite(number) && number >= 0
    ? number
    : undefined;
}

function toTenths(value: number) {
  return Math.round(value * 10) / 10;
}

function nonEmptyText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** The first brand. The product endpoint sends a comma list, search an array. */
function firstBrand(brands: unknown): string | null {
  if (Array.isArray(brands)) return nonEmptyText(brands[0]);
  return nonEmptyText(typeof brands === 'string' ? brands.split(',')[0] : null);
}

function caloriesPer100g(nutriments: Record<string, unknown>) {
  const kcal = finiteNumber(nutriments['energy-kcal_100g']);
  if (kcal !== undefined) return kcal;
  const kj = finiteNumber(nutriments['energy-kj_100g']);
  return kj === undefined ? undefined : kj / kilojoulesPerKilocalorie;
}

/**
 * Maps a raw Open Food Facts product. Returns undefined when the product has
 * no code or no name, or lacks one of the four values per 100 g.
 */
export function toOpenFoodFactsProduct(
  raw: RawProduct
): OpenFoodFactsProduct | undefined {
  const code = nonEmptyText(raw.code);
  const name = nonEmptyText(raw.product_name);
  const nutriments = raw.nutriments ?? {};
  const calories = caloriesPer100g(nutriments);
  const protein = finiteNumber(nutriments.proteins_100g);
  const carbs = finiteNumber(nutriments.carbohydrates_100g);
  const fat = finiteNumber(nutriments.fat_100g);

  if (
    !code ||
    !name ||
    calories === undefined ||
    protein === undefined ||
    carbs === undefined ||
    fat === undefined
  ) {
    return undefined;
  }

  return {
    code,
    name,
    brand: firstBrand(raw.brands),
    nutritionPer100g: {
      calories: toTenths(calories),
      protein: toTenths(protein),
      carbs: toTenths(carbs),
      fat: toTenths(fat),
    },
    soldInMilliliters:
      typeof raw.product_quantity_unit === 'string' &&
      raw.product_quantity_unit.toLowerCase() === 'ml',
  };
}

async function getJson(url: string, fetchImpl: Fetch): Promise<unknown> {
  const response = await fetchImpl(url, {
    headers: { Accept: 'application/json', 'User-Agent': userAgent },
  });
  if (!response.ok && response.status !== 404) {
    throw new Error(`Open Food Facts answered ${response.status}`);
  }
  return response.json();
}

/**
 * Reads one product by barcode. Throws when Open Food Facts cannot be reached
 * or answers with an error status other than 404.
 */
export async function lookupBarcode(
  code: string,
  fetchImpl: Fetch = fetch
): Promise<BarcodeLookup> {
  const body = (await getJson(
    `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}?fields=${productFields}`,
    fetchImpl
  )) as { status?: unknown; product?: RawProduct };

  if (body.status !== 1 || !body.product) return { status: 'not_found', code };

  const product = toOpenFoodFactsProduct({ code, ...body.product });
  return product
    ? { status: 'found', product }
    : {
        status: 'incomplete',
        code,
        name: nonEmptyText(body.product.product_name),
      };
}

/**
 * Searches products by name and brand. Returns only the products that have
 * all four values per 100 g. Open Food Facts limits search requests per IP,
 * so call it once per submitted query.
 */
export async function searchOpenFoodFacts(
  query: string,
  fetchImpl: Fetch = fetch
): Promise<OpenFoodFactsProduct[]> {
  const params = new URLSearchParams({
    q: query.trim(),
    page_size: '20',
    fields: productFields,
  });
  const body = (await getJson(
    `https://search.openfoodfacts.org/search?${params.toString()}`,
    fetchImpl
  )) as { hits?: RawProduct[] };

  return (body.hits ?? []).flatMap(hit => {
    const product = toOpenFoodFactsProduct(hit);
    return product ? [product] : [];
  });
}
