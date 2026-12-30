import { z } from 'zod';

/**
 * How data came in.
 *
 * - `manual`: the user typed the values or confirmed them directly.
 * - `pick`: the user picked saved products for an entry.
 * - `parse`: the model parsed a description or photos.
 * - `barcode_scan`: the values came from an Open Food Facts barcode lookup.
 * - `open_food_facts_search`: the user picked the values from an Open Food
 *   Facts search by name.
 */
const methodValues = [
  'manual',
  'pick',
  'parse',
  'barcode_scan',
  'open_food_facts_search',
] as const;
type MethodValue = (typeof methodValues)[number];

/** The methods that create a product. */
export const productMethodValues = [
  'manual',
  'parse',
] as const satisfies readonly MethodValue[];

/** The methods of a product history event. */
export const productEventMethodValues = [
  'manual',
  'parse',
  'barcode_scan',
  'open_food_facts_search',
] as const satisfies readonly MethodValue[];

/** The methods that log an entry. */
export const entryMethodValues = [
  'pick',
  'parse',
] as const satisfies readonly MethodValue[];

/** What one product history event records. */
export const productEventActionValues = [
  'created',
  'updated',
  'verified',
  'merged',
] as const;

export const slotValues = [
  'breakfast',
  'mid_morning',
  'lunch',
  'mid_afternoon',
  'dinner',
  'late_evening',
] as const;
export const slotSchema = z.enum(slotValues);

const nonNegativeAmountSchema = z.number().finite().nonnegative();

/** Nutrition values stored for a product or snapshotted onto a logged item. */
export const nutritionSnapshotSchema = z.object({
  caloriesKcal: nonNegativeAmountSchema,
  proteinGrams: nonNegativeAmountSchema,
  carbohydrateGrams: nonNegativeAmountSchema,
  fatGrams: nonNegativeAmountSchema,
});

export const productNutritionSchema = nutritionSnapshotSchema.extend({
  basisGrams: z.literal(100),
});

/** The daily target of each measure. Calories are in kcal; macros are in grams. */
export const nutritionTargetsSchema = z.object({
  calories: nonNegativeAmountSchema,
  protein: nonNegativeAmountSchema,
  carbohydrate: nonNegativeAmountSchema,
  fat: nonNegativeAmountSchema,
});

/** Fat blocks per Zone block. A multiplier of n puts n times the fat grams in one block. */
export const fatBlockMultiplierValues = [1, 2, 3, 4, 5] as const;
export const fatBlockMultiplierSchema = z.union([
  z.literal(1),
  z.literal(2),
  z.literal(3),
  z.literal(4),
  z.literal(5),
]);
