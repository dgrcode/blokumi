import type { Slot } from '@workspace/shared/types/nutrition';
import { createEntryWithProducts } from '@/db/queries';
import type { NutritionDatabase } from '@/db/queries';
import type { PickedProduct } from './types';

export function entryTitleFromProducts(products: PickedProduct[]) {
  if (products.length === 0) {
    throw new RangeError('A saved-products entry must contain a product');
  }
  if (products.length === 1) return products[0]!.product.name;
  return `${products[0]!.product.name} + ${products.length - 1} more`;
}

export function logPickedProducts(
  database: NutritionDatabase,
  input: {
    userId: string;
    localDate: string;
    consumedAt: Date;
    slot: Slot;
    products: PickedProduct[];
  },
  createId: () => string
) {
  const title = entryTitleFromProducts(input.products);
  return createEntryWithProducts(database, {
    entry: {
      id: createId(),
      userId: input.userId,
      localDate: input.localDate,
      slot: input.slot,
      title,
      consumedAt: input.consumedAt,
      method: 'pick',
    },
    entryProducts: input.products.map((item, sortOrder) => ({
      id: createId(),
      productId: item.product.id,
      amountGrams: item.grams,
      sortOrder,
    })),
  });
}
