import { describe, expect, it } from 'vitest';
import {
  blocksToGrams,
  caloriesFromMacroGrams,
  consumptionDots,
  gramsPerBlock,
  gramsToBlocks,
  roundToHalf,
} from '../utils/blocks';

describe('block sizes', () => {
  it('uses the Zone block sizes', () => {
    expect(gramsPerBlock('protein', 1)).toBe(7);
    expect(gramsPerBlock('carbohydrate', 1)).toBe(9);
    expect(gramsPerBlock('fat', 1)).toBe(1.5);
  });

  it('applies the fat multiplier to fat only', () => {
    expect(gramsPerBlock('fat', 3)).toBe(4.5);
    expect(gramsPerBlock('protein', 3)).toBe(7);
  });

  it('converts both ways', () => {
    expect(gramsToBlocks(210, 'protein', 1)).toBe(30);
    expect(blocksToGrams(26, 'carbohydrate', 1)).toBe(234);
    expect(blocksToGrams(30, 'fat', 2)).toBe(90);
  });
});

describe('roundToHalf', () => {
  it.each([
    [2.24, 2],
    [2.25, 2.5],
    [2.74, 2.5],
    [2.75, 3],
  ])('rounds %d to %d', (value, expected) => {
    expect(roundToHalf(value)).toBe(expected);
  });
});

describe('caloriesFromMacroGrams', () => {
  it('matches the targets in the design', () => {
    expect(
      caloriesFromMacroGrams({
        protein: blocksToGrams(30, 'protein', 1),
        carbohydrate: blocksToGrams(30, 'carbohydrate', 1),
        fat: blocksToGrams(30, 'fat', 1),
      })
    ).toBe(2325);
  });
});

describe('consumptionDots', () => {
  it('fills consumed blocks and tracks the rest of the target', () => {
    expect(consumptionDots(2.5, 4)).toEqual(['full', 'full', 'half', 'track']);
  });

  it('adds dots past the target', () => {
    expect(consumptionDots(5, 4)).toEqual([
      'full',
      'full',
      'full',
      'full',
      'full',
    ]);
  });

  it('shows only consumed dots without a target', () => {
    expect(consumptionDots(1.5, 0)).toEqual(['full', 'half']);
  });

  it('draws nothing for zero consumption and no target', () => {
    expect(consumptionDots(0, 0)).toEqual([]);
  });
});
