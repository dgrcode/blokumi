import {
  kcalPerGram,
  macroMetrics,
  type MacroMetric,
} from '@workspace/shared/utils/blocks';
import { formatAmount } from '@/lib/format';
import { formatClock } from '@/lib/local-date';
import { foldSearchText } from '@/lib/search-text';
import type { Product, ProductEvent } from '@/db/schema';
import type { NutritionPer100g } from './types';

/** A parsed product stays "to verify" until the user confirms it. */
export function needsVerification(product: Product) {
  return product.method === 'parse' && !product.labelConfirmedAt;
}

/** The nutrition per 100 g of a product. */
export function nutritionOf(product: Product): NutritionPer100g {
  return {
    calories: product.caloriesKcalPer100g,
    protein: product.proteinGramsPer100g,
    carbs: product.carbohydrateGramsPer100g,
    fat: product.fatGramsPer100g,
  };
}

/** `tags` without blanks or repeats. Case and accents do not make a tag different. */
export function uniqueTags(tags: string[]) {
  const unique = new Map<string, string>();
  for (const value of tags) {
    const tag = value.trim();
    const key = foldSearchText(tag);
    if (key && !unique.has(key)) unique.set(key, tag);
  }
  return [...unique.values()];
}

/** The tags in comma-separated `text`. See `uniqueTags`. */
export function parseProductTags(text: string) {
  return uniqueTags(text.split(','));
}

export function formatProductTags(tags: string[]) {
  return tags.join(', ');
}

/** `tags` with `oldName` added, so that a renamed product stays findable by its old name. */
export function tagsAfterRename(
  tags: string[],
  oldName: string,
  newName: string
) {
  return foldSearchText(oldName.trim()) === foldSearchText(newName.trim())
    ? tags
    : uniqueTags([...tags, oldName]);
}

export function per100gValues(product: Product) {
  return {
    protein: formatAmount(Math.round(product.proteinGramsPer100g)),
    carbohydrate: formatAmount(Math.round(product.carbohydrateGramsPer100g)),
    fat: formatAmount(Math.round(product.fatGramsPer100g)),
    kcal: formatAmount(Math.round(product.caloriesKcalPer100g)),
  };
}

const weekdayFormat = new Intl.DateTimeFormat('en-US', { weekday: 'long' });
const monthDayFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
});
const fullDateFormat = new Intl.DateTimeFormat('en-US', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/**
 * The date of an event relative to `now`, in local time: "11:23" today,
 * "Yesterday", a weekday in the last 7 days, "Nov 20" in the same year, and
 * "Nov 20, 2025" before that.
 */
export function formatEventDate(date: Date, now = new Date()) {
  const daysAgo = Math.round((startOfDay(now) - startOfDay(date)) / 86_400_000);
  if (daysAgo === 0) return formatClock(date);
  if (daysAgo === 1) return 'Yesterday';
  if (daysAgo > 1 && daysAgo < 7) return weekdayFormat.format(date);
  if (date.getFullYear() === now.getFullYear()) {
    return monthDayFormat.format(date);
  }
  return fullDateFormat.format(date);
}

const actionLabels: Record<ProductEvent['action'], string> = {
  created: 'Created',
  updated: 'Edited',
  verified: 'Verified',
  merged: 'Merged with a duplicate',
};

const verifiedLabels: Record<ProductEvent['method'], string> = {
  manual: 'Verified',
  parse: 'Verified',
  barcode_scan: 'Verified with a barcode',
  open_food_facts_search: 'Verified on Open Food Facts',
};

const updatedSuffixes: Record<ProductEvent['method'], string> = {
  manual: '',
  parse: '',
  barcode_scan: ' from a barcode',
  open_food_facts_search: ' from Open Food Facts',
};

/** Whether `event` is the "verified" half of a manual update by the user. */
function verifiesManualUpdate(event: ProductEvent, previous?: ProductEvent) {
  return (
    event.method === 'manual' &&
    previous?.action === 'updated' &&
    previous.method === 'manual' &&
    previous.revision === event.revision &&
    previous.occurredAt.getTime() === event.occurredAt.getTime()
  );
}

/**
 * "Added by Blokumi agent", "Edited from a barcode", "Verified when edited".
 * `previous` is the event just before `event` in the history, oldest first.
 */
export function productEventLabel(
  event: ProductEvent,
  previous?: ProductEvent
) {
  if (event.action === 'verified') {
    return verifiesManualUpdate(event, previous)
      ? 'Verified when edited'
      : verifiedLabels[event.method];
  }

  const created = event.action === 'created';
  const action = actionLabels[event.action];
  const label =
    event.method === 'parse'
      ? `${created ? 'Added' : action} by Blokumi agent`
      : action;
  return event.action === 'updated'
    ? `${label}${updatedSuffixes[event.method]}`
    : label;
}

/** The share of the macro calories that comes from each macro, from 0 to 1. All shares are 0 when the macros have no calories. */
export function calorieShares(grams: Record<MacroMetric, number>) {
  const kcal = macroMetrics.map(metric => grams[metric] * kcalPerGram[metric]);
  const total = kcal.reduce((sum, value) => sum + value, 0);
  return Object.fromEntries(
    macroMetrics.map((metric, index) => [
      metric,
      total > 0 ? kcal[index] / total : 0,
    ])
  ) as Record<MacroMetric, number>;
}
