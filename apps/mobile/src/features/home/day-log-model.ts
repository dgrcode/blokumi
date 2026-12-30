import type { Slot } from '@workspace/shared/types/nutrition';
import type { MacroTotals } from '@workspace/shared/utils/blocks';
import { dateTimestamp, formatClock } from '@/lib/local-date';
import type {
  DayEntryReadModel,
  DayLogReadModel,
  DaySlotReadModel,
} from '@/db/queries/read-models';
import { slotLabels } from '@/features/day/slots';

export type FoodIllustration = 'meal' | 'drink' | 'coffee' | 'snack' | 'fruit';

export type LogEntry = {
  id: string;
  title: string;
  /** The sum of the grams of the products in the entry. */
  grams: number;
  illustration: FoodIllustration;
  photoUri?: string;
};

export type LogSlot = {
  slot: Slot;
  label: string;
  /** The kcal and the grams of each macro in the slot. */
  totals: MacroTotals;
  time?: string;
  photoUri?: string;
  entries: LogEntry[];
};

function foodIllustration(title: string): FoodIllustration {
  const name = title
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim();
  if (/\b(?:smoothie|milkshake|batido)$/.test(name)) return 'drink';
  if (
    /\b(?:bowl|salad|soup|cake|muffin|bread|toast|sandwich|yogurt|pasta|rice)\b/.test(
      name
    )
  ) {
    return 'meal';
  }
  if (
    /\b(?:coffee|cafe|espresso|cappuccino|latte|macchiato|matcha|tea|chai|capuchino|cha)\b/.test(
      name
    )
  ) {
    return 'coffee';
  }
  if (
    /\b(?:water|agua|juice|jugo|zumo|sumo|smoothie|batido|soda|refresco|lemonade|limonada|milkshake|beer|cerveja|cerveza|wine|vino|vinho|kombucha)\b/.test(
      name
    ) ||
    /^(?:milk|leche|leite)$/.test(name)
  ) {
    return 'drink';
  }
  if (
    /^(?:fresh |mixed |sliced )?(?:fruits?|bananas?|platanos?|apples?|manzanas?|macas?|oranges?|naranjas?|laranjas?|mandarins?|pears?|peras?|mango(?:es|s)?|kiwis?|watermelons?|pineapples?|berries|blueberries|strawberries|raspberries|grapes|uvas)$/.test(
      name
    )
  ) {
    return 'fruit';
  }
  if (
    /\b(?:snack|bar|cookie|cookies|crackers|chips)\b/.test(name) ||
    /^(?:roasted |salted |mixed )?(?:almonds|nuts)$/.test(name)
  ) {
    return 'snack';
  }
  return 'meal';
}

function sharedSlotPhotos(entries: DayEntryReadModel[]) {
  const seen = new Set<string>();
  const shared = new Set<string>();
  for (const entry of entries) {
    for (const uri of new Set(entry.sourceImageUris)) {
      if (!uri) continue;
      if (seen.has(uri)) shared.add(uri);
      seen.add(uri);
    }
  }
  return shared;
}

function logEntry(
  entry: DayEntryReadModel,
  sharedPhotos: ReadonlySet<string>
): LogEntry {
  const title =
    entry.entryProducts.length === 1
      ? entry.entryProducts[0]!.productName
      : entry.title;
  return {
    id: entry.id,
    title,
    grams: entry.entryProducts.reduce(
      (sum, entryProduct) => sum + entryProduct.amountGrams,
      0
    ),
    illustration: foodIllustration(title),
    photoUri: entry.sourceImageUris.find(uri => uri && !sharedPhotos.has(uri)),
  };
}

function firstTime(daySlot: DaySlotReadModel) {
  const first = [...daySlot.entries].sort(
    (left, right) =>
      dateTimestamp(left.consumedAt) - dateTimestamp(right.consumedAt)
  )[0];
  return first ? formatClock(first.consumedAt) : undefined;
}

/** Lists the day's slots in the order of `dayLog.slots`. */
export function logSlots(dayLog: DayLogReadModel): LogSlot[] {
  return dayLog.slots.map(daySlot => {
    const sharedPhotos = sharedSlotPhotos(daySlot.entries);
    return {
      slot: daySlot.slot,
      label: slotLabels[daySlot.slot],
      totals: {
        kcal: daySlot.totals.caloriesKcal,
        protein: daySlot.totals.proteinGrams,
        carbohydrate: daySlot.totals.carbohydrateGrams,
        fat: daySlot.totals.fatGrams,
      },
      time: firstTime(daySlot),
      photoUri: sharedPhotos.values().next().value,
      entries: daySlot.entries.map(entry => logEntry(entry, sharedPhotos)),
    };
  });
}
