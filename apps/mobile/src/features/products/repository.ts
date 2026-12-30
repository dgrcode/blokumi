import { generateId } from '@/lib/id';
import { db } from '@/db';
import {
  createProduct,
  mergeProducts,
  updateProduct,
  type UpdateProductPatch,
} from '@/db/queries/products';
import type { Product } from '@/db/schema';
import type { OpenFoodFactsProduct } from './open-food-facts';
import { needsVerification, tagsAfterRename } from './product-view';
import type { NutritionPer100g, ProductFormValues } from './types';

/**
 * Saves the new product form.
 *
 * When `scan` is set, the product keeps the barcode. When the saved nutrition
 * also equals the scanned nutrition, the product is verified with the scan
 * method.
 */
export function createManualProduct(
  userId: string,
  values: ProductFormValues,
  scan?: ConfirmedScan
) {
  const matchesScan = valuesMatchScan(values, scan);
  const product = createProduct(
    db,
    {
      id: generateId(),
      userId,
      name: values.name,
      brand: values.brand || null,
      barcode: scan?.product.code ?? null,
      ingredients: values.ingredients || null,
      tags: values.tags,
      caloriesKcalPer100g: values.calories,
      proteinGramsPer100g: values.protein,
      carbohydrateGramsPer100g: values.carbs,
      fatGramsPer100g: values.fat,
      revision: 1,
      method: 'manual',
      labelConfirmedAt: null,
    },
    {
      id: generateId(),
      ...(matchesScan
        ? { verify: { eventId: generateId(), method: scan.method } }
        : {}),
    }
  );

  return product;
}

/** How the user found an Open Food Facts product. */
export type ProductScanMethod = 'barcode_scan' | 'open_food_facts_search';

/** An Open Food Facts product that the user confirmed. */
export interface ConfirmedScan {
  product: OpenFoodFactsProduct;
  method: ProductScanMethod;
}

function sameNutrition(a: NutritionPer100g, b: NutritionPer100g) {
  return (
    a.calories === b.calories &&
    a.protein === b.protein &&
    a.carbs === b.carbs &&
    a.fat === b.fat
  );
}

function valuesMatchScan(
  values: ProductFormValues,
  scan: ConfirmedScan | undefined
): scan is ConfirmedScan {
  return (
    scan !== undefined && sameNutrition(values, scan.product.nutritionPer100g)
  );
}

/**
 * The fields of `current` that a confirmed scan changes. The scan replaces the
 * name, the nutrition and the barcode. It replaces the brand only
 * when Open Food Facts has one. A replaced name stays as a tag.
 */
export function scannedProductPatch(
  current: Product,
  scan: ConfirmedScan
): UpdateProductPatch {
  const { product } = scan;
  const target: UpdateProductPatch = {
    caloriesKcalPer100g: product.nutritionPer100g.calories,
    proteinGramsPer100g: product.nutritionPer100g.protein,
    carbohydrateGramsPer100g: product.nutritionPer100g.carbs,
    fatGramsPer100g: product.nutritionPer100g.fat,
    barcode: product.code,
    name: product.name,
    ...(product.brand ? { brand: product.brand } : {}),
    ...(product.name !== current.name
      ? { tags: tagsAfterRename(current.tags, current.name, product.name) }
      : {}),
  };
  return Object.fromEntries(
    Object.entries(target).filter(
      ([key, value]) => current[key as keyof UpdateProductPatch] !== value
    )
  );
}

/**
 * Writes a confirmed scan and verifies the product with the scan method. When
 * the scan changes nothing, the product is only verified.
 */
export function applyConfirmedScan(
  userId: string,
  current: Product,
  scan: ConfirmedScan
) {
  const product = updateProduct(db, {
    id: current.id,
    userId,
    eventId: generateId(),
    method: scan.method,
    verify: { eventId: generateId() },
    patch: scannedProductPatch(current, scan),
  });

  if (!product) {
    throw new Error('This product is no longer available.');
  }

  return product;
}

/**
 * Merges the product that the user scanned into the saved product with the same
 * barcode. See `mergeProducts`.
 */
export function mergeScannedProduct(
  userId: string,
  input: { keepId: string; mergeId: string; method: ProductScanMethod }
) {
  return mergeProducts(db, {
    userId,
    keepId: input.keepId,
    mergeId: input.mergeId,
    eventId: generateId(),
    method: input.method,
  });
}

/**
 * Saves the edit form. See `updateProduct` for the revision.
 *
 * When `scan` is set and the saved nutrition equals the scanned nutrition, the
 * save records the scan method and the barcode, and verifies the
 * product. Otherwise it is a manual update. A manual update verifies a product
 * that `needsVerification`.
 */
export function updateExistingProduct(
  userId: string,
  original: Product,
  values: ProductFormValues,
  scan?: ConfirmedScan
) {
  const matchesScan = valuesMatchScan(values, scan);

  const product = updateProduct(db, {
    id: original.id,
    userId,
    eventId: generateId(),
    method: matchesScan ? scan.method : 'manual',
    ...(matchesScan || needsVerification(original)
      ? { verify: { eventId: generateId() } }
      : {}),
    patch: {
      name: values.name,
      brand: values.brand || null,
      ingredients: values.ingredients || null,
      tags: values.tags,
      caloriesKcalPer100g: values.calories,
      proteinGramsPer100g: values.protein,
      carbohydrateGramsPer100g: values.carbs,
      fatGramsPer100g: values.fat,
      ...(scan ? { barcode: scan.product.code } : {}),
    },
  });

  if (!product) {
    throw new Error('This product is no longer available.');
  }

  return product;
}
