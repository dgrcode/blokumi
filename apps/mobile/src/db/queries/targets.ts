import { and, desc, eq, lte } from 'drizzle-orm';
import { nutritionTargetsSchema } from '@workspace/shared/schemas/nutrition';
import type { NutritionTargets } from '@workspace/shared/types/nutrition';
import { nutritionTargets } from '../schema';
import type { NutritionTarget } from '../schema';
import type { NutritionDatabase } from './database';

/** The targets row of a user that applies at `at`, or undefined when no row starts at or before `at`. */
export function getEffectiveTargets(
  database: NutritionDatabase,
  input: { userId: string; at: Date }
): NutritionTarget | undefined {
  return database
    .select()
    .from(nutritionTargets)
    .where(
      and(
        eq(nutritionTargets.userId, input.userId),
        lte(nutritionTargets.effectiveFrom, input.at)
      )
    )
    .orderBy(desc(nutritionTargets.effectiveFrom))
    .limit(1)
    .get();
}

/**
 * The targets rows of a user that apply at some instant from `start` to `end`,
 * newest first. The row that applies at an instant is the first row whose
 * `effectiveFrom` is not after it.
 */
export function getTargetsInRange(
  database: NutritionDatabase,
  input: { userId: string; start: Date; end: Date }
): NutritionTarget[] {
  const rows = database
    .select()
    .from(nutritionTargets)
    .where(
      and(
        eq(nutritionTargets.userId, input.userId),
        lte(nutritionTargets.effectiveFrom, input.end)
      )
    )
    .orderBy(desc(nutritionTargets.effectiveFrom))
    .all();
  const firstBeforeStart = rows.findIndex(
    row => row.effectiveFrom <= input.start
  );
  return firstBeforeStart === -1 ? rows : rows.slice(0, firstBeforeStart + 1);
}

function sameTargets(row: NutritionTarget, targets: NutritionTargets) {
  return (
    row.calories === targets.calories &&
    row.protein === targets.protein &&
    row.carbohydrate === targets.carbohydrate &&
    row.fat === targets.fat
  );
}

/**
 * Saves the targets of a user from `effectiveFrom` on, and returns the row that
 * applies then. When the targets that apply at `effectiveFrom` already have the
 * same values, it writes nothing and returns that row.
 */
export function saveTargets(
  database: NutritionDatabase,
  input: {
    id: string;
    userId: string;
    effectiveFrom: Date;
    targets: NutritionTargets;
  }
): NutritionTarget {
  const targets = nutritionTargetsSchema.parse(input.targets);
  if (Number.isNaN(input.effectiveFrom.getTime())) {
    throw new RangeError('Effective target date must be valid');
  }
  const current = getEffectiveTargets(database, {
    userId: input.userId,
    at: input.effectiveFrom,
  });
  if (current && sameTargets(current, targets)) return current;

  const values = {
    id: input.id,
    userId: input.userId,
    effectiveFrom: input.effectiveFrom,
    ...targets,
  };
  return database
    .insert(nutritionTargets)
    .values(values)
    .onConflictDoUpdate({
      target: [nutritionTargets.userId, nutritionTargets.effectiveFrom],
      set: targets,
    })
    .returning()
    .get();
}
