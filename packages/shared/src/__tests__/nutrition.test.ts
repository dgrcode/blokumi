import { describe, expect, it } from 'vitest';
import {
  nutritionTargetsSchema,
  productNutritionSchema,
} from '../schemas/nutrition';

describe('productNutritionSchema', () => {
  it('accepts non-negative nutrition expressed per 100 grams', () => {
    expect(
      productNutritionSchema.parse({
        basisGrams: 100,
        caloriesKcal: 210,
        proteinGrams: 26,
        carbohydrateGrams: 0,
        fatGrams: 11,
      })
    ).toEqual({
      basisGrams: 100,
      caloriesKcal: 210,
      proteinGrams: 26,
      carbohydrateGrams: 0,
      fatGrams: 11,
    });
  });

  it('rejects negative nutrition values', () => {
    expect(() =>
      productNutritionSchema.parse({
        basisGrams: 100,
        caloriesKcal: -1,
        proteinGrams: 0,
        carbohydrateGrams: 0,
        fatGrams: 0,
      })
    ).toThrow();
  });
});

describe('nutritionTargetsSchema', () => {
  it('accepts one non-negative target per measure', () => {
    expect(
      nutritionTargetsSchema.safeParse({
        calories: 2325,
        protein: 210,
        carbohydrate: 270,
        fat: 45,
      }).success
    ).toBe(true);

    expect(
      nutritionTargetsSchema.safeParse({
        calories: 2325,
        protein: -1,
        carbohydrate: 270,
        fat: 45,
      }).success
    ).toBe(false);
  });
});
