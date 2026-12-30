import { localDateAsDate, toLocalDateKey } from '@/lib/local-date';
import type { ProductDailyGrams } from '@/db/queries/products';

export const usageGridWeeks = 20;

/** The number of filled levels in the scale. Level 0 is a day without use. */
export const usageLevelCount = 4;

/** One day of the usage grid. `future` is true for a day after `today`. */
interface UsageDay {
  localDate: string;
  grams: number;
  level: number;
  future: boolean;
}

/** The Monday that starts the first week of a grid that ends in the week of `today`. */
export function usageGridStart(today: Date, weeks = usageGridWeeks) {
  const start = new Date(today);
  start.setHours(12, 0, 0, 0);
  const daysSinceMonday = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - daysSinceMonday - (weeks - 1) * 7);
  return toLocalDateKey(start);
}

/**
 * The level of a day on a scale relative to the busiest day: 0 for no use,
 * then 1 to `usageLevelCount` in equal steps up to `maxGrams`.
 */
export function usageLevel(grams: number, maxGrams: number) {
  if (grams <= 0 || maxGrams <= 0) return 0;
  return Math.min(
    usageLevelCount,
    Math.max(1, Math.ceil((grams / maxGrams) * usageLevelCount))
  );
}

/** Columns of seven days, Monday first, from the oldest week to the week of `today`. */
export function buildUsageGrid(
  daily: ProductDailyGrams[],
  today: Date,
  weeks = usageGridWeeks
): UsageDay[][] {
  const gramsByDate = new Map(daily.map(day => [day.localDate, day.grams]));
  const maxGrams = Math.max(0, ...daily.map(day => day.grams));
  const todayKey = toLocalDateKey(today);
  const date = localDateAsDate(usageGridStart(today, weeks));

  return Array.from({ length: weeks }, () =>
    Array.from({ length: 7 }, () => {
      const localDate = toLocalDateKey(date);
      date.setDate(date.getDate() + 1);
      const grams = gramsByDate.get(localDate) ?? 0;
      return {
        localDate,
        grams,
        level: usageLevel(grams, maxGrams),
        future: localDate > todayKey,
      };
    })
  );
}
