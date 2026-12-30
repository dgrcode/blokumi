import type { ProductUse } from '@/db/queries/products';

export const productUseWindowDays = 30;

/** The time distance, in minutes, at which a past use counts half. */
const halfWeightMinutes = 90;

const minutesPerDay = 24 * 60;

/** What the ranking knows about the logged use of one product. */
interface ProductUseStats {
  /** The slots in which the product was logged, as `localDate:slot` keys. */
  daySlots: Set<string>;
  /** The entries in which the product was logged. */
  entryIds: Set<string>;
  /** The minute of the day of each entry in `entryIds`. */
  minutesOfDay: number[];
}

/** Collects the uses of each product. A product logged twice in one entry counts once. */
export function buildProductUseStats(
  uses: ProductUse[]
): Map<string, ProductUseStats> {
  const stats = new Map<string, ProductUseStats>();
  for (const use of uses) {
    let product = stats.get(use.productId);
    if (!product) {
      product = { daySlots: new Set(), entryIds: new Set(), minutesOfDay: [] };
      stats.set(use.productId, product);
    }
    product.daySlots.add(`${use.localDate}:${use.slot}`);
    if (!product.entryIds.has(use.entryId)) {
      product.entryIds.add(use.entryId);
      product.minutesOfDay.push(
        use.consumedAt.getHours() * 60 + use.consumedAt.getMinutes()
      );
    }
  }
  return stats;
}

/**
 * The weight of one past use at `minuteOfDay` for a reference at
 * `referenceMinute`. It is 1 at the same time of day, 0.5 at
 * `halfWeightMinutes`, and close to 0 at four hours. The distance goes around
 * midnight.
 */
export function timeOfDayWeight(
  minuteOfDay: number,
  referenceMinute: number
): number {
  const difference = Math.abs(minuteOfDay - referenceMinute) % minutesPerDay;
  const distance = Math.min(difference, minutesPerDay - difference);
  return 0.5 ** ((distance / halfWeightMinutes) ** 2);
}

/**
 * Sorts `products` by their logged use, highest first. The sort is stable,
 * so products with the same score keep their input order.
 *
 * The order is:
 * 1. The shared use with `withProductIds`. For each product of
 *    `withProductIds`, a slot of a day in common counts 1, and each entry in common
 *    counts 1 more. A product does not count its use with itself.
 * 2. The uses near `referenceMinute`: the sum of `timeOfDayWeight` over the
 *    uses of the product.
 */
export function rankProductsByUse<T extends { id: string }>(
  products: T[],
  input: {
    stats: Map<string, ProductUseStats>;
    withProductIds: string[];
    referenceMinute: number;
  }
): T[] {
  const sharedUseOf = (productId: string, stats: ProductUseStats) => {
    let score = 0;
    for (const otherId of input.withProductIds) {
      if (otherId === productId) continue;
      const other = input.stats.get(otherId);
      if (!other) continue;
      for (const daySlot of stats.daySlots) {
        if (other.daySlots.has(daySlot)) score += 1;
      }
      for (const entryId of stats.entryIds) {
        if (other.entryIds.has(entryId)) score += 1;
      }
    }
    return score;
  };

  const timedUseOf = (stats: ProductUseStats) =>
    stats.minutesOfDay.reduce(
      (total, minute) => total + timeOfDayWeight(minute, input.referenceMinute),
      0
    );

  return products
    .map(product => {
      const stats = input.stats.get(product.id);
      return {
        product,
        sharedUse: stats ? sharedUseOf(product.id, stats) : 0,
        timedUse: stats ? timedUseOf(stats) : 0,
      };
    })
    .sort(
      (left, right) =>
        right.sharedUse - left.sharedUse || right.timedUse - left.timedUse
    )
    .map(({ product }) => product);
}
