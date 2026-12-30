import { z } from 'zod';

/** A product as a person names it: the name, and the brand when known. */
export const decisionProductSchema = z.object({
  name: z.string().trim().min(1).max(200),
  brand: z.string().trim().max(200).nullable(),
});

/**
 * Asks if two product descriptions name the same food. `saved` is the product
 * the user has, and `found` is the product that a lookup returned for it.
 *
 * `shareMeals` is the consent of the user to store the products of this
 * request. When it is absent, the user did not give consent.
 */
export const sameProductRequestSchema = z.object({
  saved: decisionProductSchema,
  found: decisionProductSchema,
  shareMeals: z.boolean().optional(),
});

export const sameProductResponseSchema = z.object({
  same: z.boolean(),
});
