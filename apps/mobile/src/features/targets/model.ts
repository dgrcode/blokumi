import { fatBlockMultiplierValues } from '@workspace/shared/schemas/nutrition';
import type {
  FatBlockMultiplier,
  NutritionTargets,
} from '@workspace/shared/types/nutrition';
import {
  blocksToGrams,
  caloriesFromMacroGrams,
  gramsPerBlock,
  gramsToBlocks,
  macroMetrics,
  roundToHalf,
  zoneBlockGrams,
  type MacroMetric,
} from '@workspace/shared/utils/blocks';
import { parseDraftNumber } from '@/lib/draft-number';
import { formatAmount } from '@/lib/format';
import type { NutritionTarget } from '@/db/schema';

/** The editable state of the Targets screen. */
export type TargetsDraft = {
  /** The text of the blocks per day, as the user types it. */
  blocksPerDay: string;
  fatMultiplier: FatBlockMultiplier;
};

/** The number of blocks of each macro in the default target. */
const defaultBlocksPerMacro = 25;

/** The fat multiplier of the default target. */
const defaultFatMultiplier: FatBlockMultiplier = 2;

const calendarCalorieTargetTolerance = 0.05;
export type CalorieTargetStatus = 'met' | 'over' | 'under';

export function getCalorieTargetStatus(
  consumed: number,
  target: number
): CalorieTargetStatus {
  const difference = consumed - target;
  if (Math.abs(difference) <= target * calendarCalorieTargetTolerance) {
    return 'met';
  }
  return difference > 0 ? 'over' : 'under';
}

/** Gram targets for a user with no saved targets. */
function defaultMacroTargets(): Record<MacroMetric, number> {
  return Object.fromEntries(
    macroMetrics.map(metric => [
      metric,
      blocksToGrams(defaultBlocksPerMacro, metric, defaultFatMultiplier),
    ])
  ) as Record<MacroMetric, number>;
}

/**
 * Returns the saved targets, or the default targets when `saved` is undefined.
 * The default calories are the kcal of the default macros.
 */
export function dailyTargets(
  saved: NutritionTarget | undefined
): NutritionTargets {
  if (saved) {
    const { calories, protein, carbohydrate, fat } = saved;
    return { calories, protein, carbohydrate, fat };
  }
  const macros = defaultMacroTargets();
  return { ...macros, calories: caloriesFromMacroGrams(macros) };
}

/**
 * The fat multiplier of the targets: the fat grams of one protein block,
 * divided by the base fat grams of a block. It rounds to the nearest allowed
 * multiplier, and it is 1 when the protein target is 0.
 */
export function fatMultiplierOf(targets: NutritionTargets): FatBlockMultiplier {
  const blocks = targets.protein / zoneBlockGrams.protein;
  if (blocks <= 0) return 1;
  const ratio = targets.fat / (blocks * zoneBlockGrams.fat);
  const first = fatBlockMultiplierValues[0];
  const last = fatBlockMultiplierValues[fatBlockMultiplierValues.length - 1]!;
  return Math.min(
    last,
    Math.max(first, Math.round(ratio))
  ) as FatBlockMultiplier;
}

export function draftFromSaved(targets: NutritionTargets): TargetsDraft {
  return {
    blocksPerDay: String(blocksPerDay(targets)),
    fatMultiplier: fatMultiplierOf(targets),
  };
}

/** Returns true when the two drafts have the same text and fat multiplier. */
export function isSameDraft(a: TargetsDraft, b: TargetsDraft) {
  return (
    a.blocksPerDay === b.blocksPerDay && a.fatMultiplier === b.fatMultiplier
  );
}

type TargetsValidation =
  | {
      ok: true;
      targets: NutritionTargets;
    }
  | { ok: false; error: string };

/**
 * Converts the draft to gram targets. The calorie target is always the sum
 * of the macro targets, so it cannot disagree with them.
 */
export function validateTargets(draft: TargetsDraft): TargetsValidation {
  const blocks = parseDraftNumber(draft.blocksPerDay);
  if (blocks === undefined || !Number.isInteger(blocks)) {
    return { ok: false, error: 'Enter a whole number of blocks per day.' };
  }
  const grams = Object.fromEntries(
    macroMetrics.map(metric => [
      metric,
      Math.round(blocksToGrams(blocks, metric, draft.fatMultiplier) * 10) / 10,
    ])
  ) as Record<MacroMetric, number>;

  return {
    ok: true,
    targets: { ...grams, calories: caloriesFromMacroGrams(grams) },
  };
}

/** Blocks for one gram amount, rounded to a half block. */
export function blocksFor(
  grams: number,
  metric: MacroMetric,
  fatMultiplier: FatBlockMultiplier
) {
  return roundToHalf(gramsToBlocks(grams, metric, fatMultiplier));
}

/** The daily target in blocks, rounded to a half block. */
export function blocksPerDay(targets: NutritionTargets) {
  return roundToHalf(targets.protein / zoneBlockGrams.protein);
}

/** "30/day" */
export function blocksTargetSummary(targets: NutritionTargets) {
  return `${formatAmount(blocksPerDay(targets))}/day`;
}

/** "2,275 kcal" */
export function caloriesSummary(calories: number) {
  return `${formatAmount(Math.round(calories))} kcal`;
}

/** "P175 / C225 / F75 g": the grams of protein, carbs and fat. */
export function macrosTargetSummary(targets: NutritionTargets) {
  const grams = (value: number) => formatAmount(Math.round(value));
  return `P${grams(targets.protein)} / C${grams(targets.carbohydrate)} / F${grams(targets.fat)} g`;
}

/** The calories text of the draft, without the unit, or undefined when the blocks do not parse. */
export function draftCalorieAmount(draft: TargetsDraft) {
  const result = validateTargets(draft);
  return result.ok
    ? formatAmount(Math.round(result.targets.calories))
    : undefined;
}

/**
 * Says what a block is and what the fat multiplier does. When the blocks field
 * parses, it adds the daily target of the draft.
 */
export function blockExplanation(draft: TargetsDraft) {
  const { protein, carbohydrate, fat } = zoneBlockGrams;
  const lines = [
    'One block contains:',
    `${formatAmount(protein)} g protein · ${formatAmount(carbohydrate)} g carbs · ${formatAmount(fat)} g base fat`,
    '',
    `The fat multiplier adjusts only fat. With ×${draft.fatMultiplier}, each block contains ${formatAmount(gramsPerBlock('fat', draft.fatMultiplier))} g of fat.`,
  ];
  const blocks = parseDraftNumber(draft.blocksPerDay);
  const result = validateTargets(draft);
  if (blocks !== undefined && result.ok) {
    const { targets } = result;
    const amount = (value: number) => formatAmount(Math.round(value));
    lines.push(
      '',
      `Your daily target (${formatAmount(blocks)} blocks, fat ×${draft.fatMultiplier}):`,
      `${amount(targets.protein)} g protein`,
      `${amount(targets.carbohydrate)} g carbs`,
      `${amount(targets.fat)} g fat`,
      `${amount(targets.calories)} kcal`
    );
  }
  return lines.join('\n');
}
