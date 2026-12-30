import type { Product } from '@/db/schema';

export type PickedProduct = {
  product: Product;
  grams: number;
};
