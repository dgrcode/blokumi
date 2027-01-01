import type {
  FatBlockMultiplier,
  NutritionSnapshot,
  NutritionTargets,
} from '@workspace/shared/types/nutrition';
import {
  consumptionDots,
  macroMetrics,
  type BlockDot,
  type MacroMetric,
} from '@workspace/shared/utils/blocks';
import { formatAmount } from '@/lib/format';
import { localDateAsDate } from '@/lib/local-date';
import type { SevenDayNutritionReadModel } from '@/db/queries/read-models';
import { blocksFor } from '@/features/targets/model';

const macroGramKeys: Record<
  MacroMetric,
  'proteinGrams' | 'carbohydrateGrams' | 'fatGrams'
> = {
  protein: 'proteinGrams',
  carbohydrate: 'carbohydrateGrams',
  fat: 'fatGrams',
};

const macroNames: Record<MacroMetric, string> = {
  protein: 'Protein',
  carbohydrate: 'Carbs',
  fat: 'Fat',
};

export type CalorieBar = {
  fill: number;
  remainingFill: number;
  /** The share of the bar for calories eaten beyond the target. Undefined below the target. */
  over?: number;
};

type CalorieSummary = {
  kcal: number;
  target: number;
  bar: CalorieBar;
};

export function calorieSummary(
  totals: NutritionSnapshot,
  targets: NutritionTargets
): CalorieSummary {
  const kcal = Math.round(totals.caloriesKcal);
  const target = Math.round(targets.calories);
  const scale = Math.max(kcal, target, 1);
  return {
    kcal,
    target,
    bar: {
      fill: kcal / scale,
      remainingFill: Math.max(0, target - kcal) / scale,
      over: kcal >= target ? (kcal - target) / scale : undefined,
    },
  };
}

export type MacroColumn = {
  metric: MacroMetric;
  name: string;
  /** The blocks eaten, rounded to a half block. */
  amount: string;
  dots: BlockDot[];
  /** The grams eaten. */
  caption: string;
  accessibilityLabel: string;
};

export function macroColumns(
  totals: NutritionSnapshot,
  targets: NutritionTargets,
  fatMultiplier: FatBlockMultiplier
): MacroColumn[] {
  return macroMetrics.map(metric => {
    const grams = totals[macroGramKeys[metric]];
    const gramsText = `${formatAmount(Math.round(grams))} g`;
    const name = macroNames[metric];
    const value = blocksFor(grams, metric, fatMultiplier);
    const target = blocksFor(targets[metric], metric, fatMultiplier);
    const amount = formatAmount(value);
    return {
      metric,
      name,
      amount,
      dots: consumptionDots(value, target),
      caption: gramsText,
      accessibilityLabel: `${name}: ${amount} of ${formatAmount(target)} blocks, ${gramsText}`,
    };
  });
}

export type WeekTabKey = 'total' | MacroMetric;

type WeekRow = {
  localDate: string;
  /** "We" */
  day: string;
  /** "Wednesday 11 Nov" */
  dayLabel: string;
  /** Null when the day has 0 kcal. */
  value: number | null;
  valueText: string;
  /** The bar's fill as a fraction of the full width. */
  fill: number;
};

type WeekTab = {
  key: WeekTabKey;
  label: string;
  /** The unit of one day's value: "kcal" or "g". */
  unit: string;
  /** The average over the days with more than 0 kcal. Null when there are none. */
  average: number | null;
  /** One row for each day, in the reverse order of the days in the read model. */
  rows: WeekRow[];
  target: number;
  /** The target's position on the bars, as a fraction of the full width. */
  targetFraction: number;
  format: (value: number) => string;
};

export type WeekSummary = {
  /** The number of the seven days that have more than 0 kcal. */
  loggedDays: number;
  tabs: WeekTab[];
};

const weekdayFormat = new Intl.DateTimeFormat('en-US', { weekday: 'short' });
const dayLabelFormat = new Intl.DateTimeFormat('en-GB', {
  weekday: 'long',
  day: 'numeric',
  month: 'short',
});

export function weekSummary(
  week: SevenDayNutritionReadModel,
  targets: NutritionTargets
): WeekSummary {
  const tab = (
    key: WeekTabKey,
    label: string,
    unit: string,
    valueOf: (day: NutritionSnapshot) => number,
    target: number
  ): WeekTab => {
    const values = week.days.map(day =>
      day.caloriesKcal > 0 ? valueOf(day) : null
    );
    const present = values.filter((value): value is number => value !== null);
    const average =
      present.length === 0
        ? null
        : present.reduce((sum, value) => sum + value, 0) / present.length;
    const scale = Math.max(...present, target, 1);
    const format = (value: number) => formatAmount(Math.round(value));
    return {
      key,
      label,
      unit,
      average,
      target,
      targetFraction: target / scale,
      format,
      rows: week.days
        .map((day, index) => {
          const value = values[index] ?? null;
          const date = localDateAsDate(day.localDate);
          const base = {
            localDate: day.localDate,
            day: weekdayFormat.format(date).slice(0, 2),
            dayLabel: dayLabelFormat.format(date).replace(',', ''),
          };
          if (value === null) {
            return { ...base, value, valueText: '—', fill: 0 };
          }
          return {
            ...base,
            value,
            valueText: format(value),
            fill: value / scale,
          };
        })
        .reverse(),
    };
  };

  const tabs: WeekTab[] = [
    tab(
      'total',
      'Calories',
      'kcal',
      day => Math.round(day.caloriesKcal),
      Math.round(targets.calories)
    ),
    ...macroMetrics.map(metric =>
      tab(
        metric,
        macroNames[metric],
        'g',
        day => Math.round(day[macroGramKeys[metric]]),
        Math.round(targets[metric])
      )
    ),
  ];

  return {
    loggedDays: week.days.filter(day => day.caloriesKcal > 0).length,
    tabs,
  };
}
