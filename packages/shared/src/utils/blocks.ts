import type { FatBlockMultiplier } from '@workspace/shared/types/nutrition';

/** The three macros that have a Zone block size. */
export type MacroMetric = 'protein' | 'carbohydrate' | 'fat';

/** The kcal and the grams of each macro. */
export type MacroTotals = Record<MacroMetric | 'kcal', number>;

export const macroMetrics: readonly MacroMetric[] = [
  'protein',
  'carbohydrate',
  'fat',
];

/** Zone Diet grams in one block, before the fat multiplier. */
export const zoneBlockGrams: Record<MacroMetric, number> = {
  protein: 7,
  carbohydrate: 9,
  fat: 1.5,
};

export const kcalPerGram: Record<MacroMetric, number> = {
  protein: 4,
  carbohydrate: 4,
  fat: 9,
};

/** One dot in a block grid: a consumed block, a consumed half block, or a block still to eat. */
export type BlockDot = 'full' | 'half' | 'track';

export function gramsPerBlock(
  metric: MacroMetric,
  fatMultiplier: FatBlockMultiplier
) {
  return metric === 'fat'
    ? zoneBlockGrams.fat * fatMultiplier
    : zoneBlockGrams[metric];
}

export function roundToHalf(value: number) {
  return Math.round(value * 2) / 2;
}

export function gramsToBlocks(
  grams: number,
  metric: MacroMetric,
  fatMultiplier: FatBlockMultiplier
) {
  return grams / gramsPerBlock(metric, fatMultiplier);
}

export function blocksToGrams(
  blocks: number,
  metric: MacroMetric,
  fatMultiplier: FatBlockMultiplier
) {
  return blocks * gramsPerBlock(metric, fatMultiplier);
}

/** The kcal in the given grams of the three macros, rounded to a whole number. */
export function caloriesFromMacroGrams(grams: Record<MacroMetric, number>) {
  return Math.round(
    macroMetrics.reduce(
      (total, metric) => total + grams[metric] * kcalPerGram[metric],
      0
    )
  );
}

/**
 * Lays out a dot grid for consumed blocks against an optional target. The grid
 * has one dot per target block; consumption past the target adds more dots. With
 * no target (`targetBlocks` 0) the grid has only the consumed dots.
 */
export function consumptionDots(
  consumedBlocks: number,
  targetBlocks: number
): BlockDot[] {
  const filled = Math.max(0, roundToHalf(consumedBlocks));
  const length = Math.max(Math.ceil(targetBlocks), Math.ceil(filled));
  return Array.from({ length }, (_, index) => {
    if (index + 1 <= filled) return 'full';
    if (index < filled) return 'half';
    return 'track';
  });
}
