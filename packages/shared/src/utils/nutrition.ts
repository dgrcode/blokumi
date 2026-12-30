import type {
  NutritionSnapshot,
  Slot,
} from '@workspace/shared/types/nutrition';

export const zeroNutrition: NutritionSnapshot = {
  caloriesKcal: 0,
  proteinGrams: 0,
  carbohydrateGrams: 0,
  fatGrams: 0,
};

export function addNutrition(
  left: NutritionSnapshot,
  right: NutritionSnapshot
): NutritionSnapshot {
  return {
    caloriesKcal: left.caloriesKcal + right.caloriesKcal,
    proteinGrams: left.proteinGrams + right.proteinGrams,
    carbohydrateGrams: left.carbohydrateGrams + right.carbohydrateGrams,
    fatGrams: left.fatGrams + right.fatGrams,
  };
}

export function scaleNutritionPer100g(
  nutrition: NutritionSnapshot,
  amountGrams: number
): NutritionSnapshot {
  if (!Number.isFinite(amountGrams) || amountGrams <= 0) {
    throw new RangeError('Amount must be a positive number of grams');
  }

  const scale = amountGrams / 100;
  return {
    caloriesKcal: nutrition.caloriesKcal * scale,
    proteinGrams: nutrition.proteinGrams * scale,
    carbohydrateGrams: nutrition.carbohydrateGrams * scale,
    fatGrams: nutrition.fatGrams * scale,
  };
}

interface LocalClockTime {
  hour: number;
  minute: number;
}

const slotStarts: Array<{ slot: Slot; startsAtMinute: number }> = [
  { slot: 'breakfast', startsAtMinute: 5 * 60 },
  { slot: 'mid_morning', startsAtMinute: 10 * 60 },
  { slot: 'lunch', startsAtMinute: 12 * 60 },
  { slot: 'mid_afternoon', startsAtMinute: 15 * 60 },
  { slot: 'dinner', startsAtMinute: 18 * 60 },
  { slot: 'late_evening', startsAtMinute: 22 * 60 },
];

/** Maps an explicit local wall-clock time to a stable default slot. */
export function slotFromClock(localTime: LocalClockTime): Slot {
  const { hour, minute } = localTime;
  if (
    !Number.isInteger(hour) ||
    hour < 0 ||
    hour > 23 ||
    !Number.isInteger(minute) ||
    minute < 0 ||
    minute > 59
  ) {
    throw new RangeError('Local time must contain a valid hour and minute');
  }

  const minuteOfDay = hour * 60 + minute;
  let match: Slot | undefined;
  for (const start of slotStarts) {
    if (minuteOfDay < start.startsAtMinute) break;
    match = start.slot;
  }

  // The period after midnight belongs to late evening until breakfast starts.
  return match ?? 'late_evening';
}

/** Returns ascending ISO local-date keys ending on the supplied date. */
export function localDateRangeEnding(
  endLocalDate: string,
  dayCount: number
): string[] {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(endLocalDate);
  if (!match || !Number.isInteger(dayCount) || dayCount <= 0) {
    throw new RangeError('Expected a YYYY-MM-DD date and positive day count');
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const end = new Date(Date.UTC(year, month - 1, day));
  if (
    end.getUTCFullYear() !== year ||
    end.getUTCMonth() !== month - 1 ||
    end.getUTCDate() !== day
  ) {
    throw new RangeError('Expected a valid calendar date');
  }

  return Array.from({ length: dayCount }, (_, index) => {
    const date = new Date(end);
    date.setUTCDate(end.getUTCDate() - (dayCount - 1 - index));
    return date.toISOString().slice(0, 10);
  });
}

const minutesPerDay = 24 * 60;

/**
 * The minute of the day that represents `slot` at the local time `localTime`.
 * It is the minute of `localTime` when that time is in the slot.
 * Otherwise it is the middle of the slot. For this calculation, a slot ends at
 * midnight at the latest.
 */
export function representativeMinuteOfDay(
  slot: Slot,
  localTime: LocalClockTime
): number {
  if (slotFromClock(localTime) === slot) {
    return localTime.hour * 60 + localTime.minute;
  }

  const index = slotStarts.findIndex(start => start.slot === slot);
  const start = slotStarts[index]!.startsAtMinute;
  const next = slotStarts[index + 1]?.startsAtMinute ?? minutesPerDay;
  return (start + next) / 2;
}
