import { inArray } from 'drizzle-orm';
import type { ProductMethod } from '@workspace/shared/types/nutrition';
import { db } from '@/db';
import { createProduct } from '@/db/queries/products';
import { products } from '@/db/schema';

/** A table of sample foods. Each value is the name, then kcal, protein, carbs and fat per 100 g. */
export type FoodTable = Record<
  string,
  readonly [string, number, number, number, number]
>;

export const foods = {
  yogurt: ['Greek yogurt 2%', 73, 10, 4, 2],
  oats: ['Rolled oats', 379, 13, 68, 6.5],
  banana: ['Banana', 89, 1.1, 23, 0.3],
  egg: ['Whole egg', 143, 12.6, 0.7, 9.5],
  toast: ['Wholegrain toast', 250, 12, 41, 3.5],
  chicken: ['Grilled chicken breast', 165, 31, 0, 3.6],
  rice: ['Cooked brown rice', 123, 2.7, 26, 1],
  oil: ['Olive oil', 884, 0, 0, 100],
  salmon: ['Baked salmon', 206, 22, 0, 13],
  sweetPotato: ['Roasted sweet potato', 90, 2, 21, 0.2],
  pasta: ['Cooked pasta', 158, 5.8, 31, 0.9],
  tomato: ['Tomato sauce', 50, 1.5, 8, 1.5],
  almonds: ['Almonds', 579, 21, 22, 50],
  apple: ['Apple', 52, 0.3, 14, 0.2],
  lentils: ['Lentil stew', 116, 9, 20, 0.4],
  pizza: ['Pizza margherita', 266, 11, 33, 10],
  chocolate: ['Dark chocolate', 546, 4.9, 61, 31],
} as const satisfies FoodTable;

export type Food = keyof typeof foods;

/** The id of the product for `food` that `ensureMockProducts` creates. */
export function mockProductId(prefix: string, food: string) {
  return `${prefix}product-${food}`;
}

/**
 * Creates a product for each food in `table` that has no product yet. Each id
 * starts with `prefix`.
 */
export function ensureMockProducts(
  userId: string,
  prefix: string,
  table: FoodTable = foods,
  method: ProductMethod = 'manual'
) {
  const names = Object.keys(table);
  const existing = new Set(
    db
      .select({ id: products.id })
      .from(products)
      .where(
        inArray(
          products.id,
          names.map(food => mockProductId(prefix, food))
        )
      )
      .all()
      .map(row => row.id)
  );
  for (const food of names) {
    const id = mockProductId(prefix, food);
    if (existing.has(id)) continue;
    const [name, kcal, protein, carbs, fat] = table[food]!;
    createProduct(
      db,
      {
        id,
        userId,
        name,
        caloriesKcalPer100g: kcal,
        proteinGramsPer100g: protein,
        carbohydrateGramsPer100g: carbs,
        fatGramsPer100g: fat,
        method,
      },
      { id: `${prefix}event-${food}` }
    );
  }
}
