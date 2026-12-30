import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { macroMetrics, type MacroMetric } from '@workspace/shared/utils/blocks';
import { formatAmount } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  CardTitle,
  MacroName,
  macroStyles,
  widthClass,
} from '@/components/core';
import { calorieShares } from './product-view';

/** The macro card title. `basis` describes what the values apply to. */
export function MacrosHeading({ basis }: { basis?: string }) {
  return (
    <View className='flex-row flex-wrap items-baseline justify-between gap-x-3'>
      <CardTitle>Macros</CardTitle>
      {basis ? (
        <Text className='type-caption-md text-muted-foreground'>{basis}</Text>
      ) : null}
    </View>
  );
}

/** The calories and macro amounts for the food shown on the screen. */
export function MacrosCard({
  kcal,
  grams,
  basis,
  children,
}: {
  kcal: number;
  grams: Record<MacroMetric, number>;
  basis?: string;
  children?: ReactNode;
}) {
  return (
    <View className='bg-soft-cloud gap-4 rounded-3xl p-4'>
      <MacrosHeading basis={basis} />
      <MacroCalorieBar kcal={kcal} grams={grams} />
      <MacroLegend grams={grams} />
      {children}
    </View>
  );
}

/** The calorie total and the share from each macro. */
function MacroCalorieBar({
  kcal,
  grams,
}: {
  kcal: number;
  grams: Record<MacroMetric, number>;
}) {
  const shares = calorieShares(grams);
  const visible = macroMetrics.filter(metric => shares[metric] > 0);

  const speech = macroMetrics
    .map(
      metric =>
        `${macroStyles[metric].name} ${Math.round(shares[metric] * 100)}%`
    )
    .join(', ');

  return (
    <View
      accessible
      accessibilityLabel={`${formatAmount(Math.round(kcal))} kcal. Share of calories: ${speech}`}
      className='gap-2'
    >
      <View className='flex-row items-baseline gap-1.5'>
        <Text className='type-heading-lg text-foreground tabular-nums'>
          {formatAmount(Math.round(kcal))}
        </Text>
        <Text className='type-caption-md text-muted-foreground'>kcal</Text>
      </View>
      <View className='bg-secondary h-2.5 flex-row overflow-hidden rounded-full'>
        {visible.map((metric, index) => (
          <View
            key={metric}
            className={cn(
              'h-full',
              macroStyles[metric].fill,
              index === visible.length - 1
                ? 'flex-1'
                : widthClass(shares[metric])
            )}
          />
        ))}
      </View>
    </View>
  );
}

/** The gram amounts and data colors for the macros in the bar. */
function MacroLegend({ grams }: { grams: Record<MacroMetric, number> }) {
  return (
    <View className='flex-row gap-2'>
      {macroMetrics.map(metric => (
        <View
          key={metric}
          accessible
          accessibilityLabel={`${macroStyles[metric].name}: ${formatAmount(Math.round(grams[metric]))} grams`}
          className='min-w-0 flex-1 gap-0.5'
        >
          <MacroName
            name={macroStyles[metric].name}
            dotClassName={macroStyles[metric].fill}
            className='type-caption-md text-muted-foreground'
          />
          <Text className='type-body-strong text-foreground tabular-nums'>
            {formatAmount(Math.round(grams[metric]))}
            <Text className='text-muted-foreground'> g</Text>
          </Text>
        </View>
      ))}
    </View>
  );
}
