import { type ReactNode } from 'react';
import { useRouter } from 'expo-router';
import KVStore from 'expo-sqlite/kv-store';
import { ChevronsUpDown, Grid2x2 } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  LayoutAnimationConfig,
  LinearTransition,
} from 'react-native-reanimated';
import { create } from 'zustand';
import { formatAmount } from '@/lib/format';
import { environmentStorageKey } from '@/lib/runtime';
import { cn } from '@/lib/utils';
import { BlockDots, CardTitle, widthClass } from '@/components/core';
import { Icon } from '@/components/ui/icon';
import type { useDayData } from '@/features/day/day-data';
import type { DaySection } from '@/features/day/sticky-day-cards';
import {
  calorieSummary,
  macroColumns,
  type CalorieBar,
  type MacroColumn,
} from './analytics-model';
import { TargetMenu } from './target-menu';

function TargetRow({ label, menu }: { label: string; menu: ReactNode }) {
  return (
    <View className='min-h-6 flex-row items-center justify-between gap-2'>
      <Text className='type-body-md text-muted-foreground min-w-0 flex-1 text-[15px] leading-5 tabular-nums'>
        {label}
      </Text>
      {menu}
    </View>
  );
}

/** A critically damped spring for bars that grow as entries land. */
const barTransition = LinearTransition.springify()
  .dampingRatio(1)
  .duration(450);

const calorieViewDuration = 180;
const calorieViewEntering = FadeIn.duration(calorieViewDuration).easing(
  Easing.bezier(0.23, 1, 0.32, 1)
);

const calorieFocusTransition = `opacity ${calorieViewDuration}ms cubic-bezier(0.23, 1, 0.32, 1)`;

const calorieFocusStyles = {
  eaten: { transition: calorieFocusTransition, opacity: 0 },
  left: { transition: calorieFocusTransition, opacity: 1 },
};

type CalorieView = 'eaten' | 'left';

const calorieViewKey = environmentStorageKey('home.calorie-view');

function readCalorieView(): CalorieView {
  try {
    return KVStore.getItemSync(calorieViewKey) === 'left' ? 'left' : 'eaten';
  } catch {
    return 'eaten';
  }
}

/** The calorie view that all mounted days share. */
const useCalorieView = create<{ view: CalorieView; toggle: () => void }>(
  (set, get) => ({
    view: readCalorieView(),
    toggle: () => {
      const view = get().view === 'eaten' ? 'left' : 'eaten';
      set({ view });
      try {
        KVStore.setItemSync(calorieViewKey, view);
      } catch {}
    },
  })
);

/** At or past the target, a marker separates the target from the calories eaten beyond it. */
function CalorieBarView({ bar, view }: { bar: CalorieBar; view: CalorieView }) {
  const focusStyle = calorieFocusStyles[view];
  if (bar.over === undefined) {
    return (
      <View className='h-4 justify-center'>
        <View className='bg-secondary h-2 flex-row overflow-hidden rounded-full'>
          <Animated.View
            layout={barTransition}
            className={cn('bg-data-calories h-full', widthClass(bar.fill))}
          />
          <Animated.View
            className='bg-secondary/85 absolute inset-0 flex-row justify-end'
            style={focusStyle}
          >
            <View
              className={cn(
                'bg-data-calories h-full',
                widthClass(bar.remainingFill)
              )}
            />
          </Animated.View>
        </View>
      </View>
    );
  }
  return (
    <View className='h-4 flex-row items-center'>
      <View className='bg-data-calories h-2 min-w-0 flex-1 overflow-hidden rounded-full'>
        <Animated.View
          className='bg-secondary/85 absolute inset-0'
          style={focusStyle}
        />
      </View>
      <View className='w-2.5 items-center'>
        <View className='bg-data-calories h-4 w-0.5 rounded-full' />
      </View>
      {bar.over > 0 ? (
        <View
          className={cn(
            'bg-data-calories h-2 min-w-2 rounded-full',
            widthClass(bar.over)
          )}
        />
      ) : null}
    </View>
  );
}

function CalorieFigure({
  view,
  figure,
  unit,
}: {
  view: CalorieView;
  figure: number;
  unit: string;
}) {
  return (
    <LayoutAnimationConfig skipEntering>
      <Animated.View
        key={view}
        entering={calorieViewEntering}
        className='flex-row items-baseline gap-1.5'
      >
        <Text className='font-body-semibold text-foreground text-[54px] leading-[58px] tracking-[-1.6px] tabular-nums'>
          {formatAmount(figure)}
        </Text>
        <Text className='font-body-semibold text-muted-foreground text-[17px]'>
          {unit}
        </Text>
      </Animated.View>
    </LayoutAnimationConfig>
  );
}

function MacroColumnView({
  column,
  empty,
}: {
  column: MacroColumn;
  empty: boolean;
}) {
  return (
    <View
      accessible
      accessibilityLabel={column.accessibilityLabel}
      className='min-w-0 flex-1 gap-2.5'
    >
      <View className='w-[90px] flex-row items-baseline justify-between gap-1.5'>
        <Text className='font-body-semibold text-foreground text-[13px]'>
          {column.name}
        </Text>
      </View>
      <View className={cn(empty && 'opacity-60')}>
        <BlockDots dots={column.dots} metric={column.metric} size='xl' />
      </View>
      {empty ? null : (
        <Text className='font-body-medium text-foreground text-xs leading-4 tabular-nums'>
          {column.amount}
          <Text className='font-body text-muted-foreground'>
            {` ·\u00a0${column.caption.replace(' ', '\u00a0')}`}
          </Text>
        </Text>
      )}
    </View>
  );
}

export function useDaySummarySection(
  data: NonNullable<ReturnType<typeof useDayData>['data']>
): DaySection {
  const router = useRouter();
  const { dayLog, fatMultiplier, targets } = data;
  const calories = calorieSummary(dayLog.totals, targets);
  const { view: chosenView, toggle: toggleView } = useCalorieView();
  const hasEntries = dayLog.slots.length > 0;
  const view: CalorieView = hasEntries ? chosenView : 'eaten';
  const remaining = calories.target - calories.kcal;
  const otherName = remaining < 0 ? 'over' : 'left';
  const figure = view === 'left' ? Math.abs(remaining) : calories.kcal;
  const title = view === 'left' ? `Calories ${otherName}` : 'Calories eaten';
  const unit = 'kcal';
  const calorieTargetLabel = `Target: ${formatAmount(calories.target)} ${unit}`;

  const columns = macroColumns(dayLog.totals, targets, fatMultiplier);
  const noMacros =
    !hasEntries ||
    (dayLog.totals.proteinGrams === 0 &&
      dayLog.totals.carbohydrateGrams === 0 &&
      dayLog.totals.fatGrams === 0);

  return {
    title: (
      <View className='min-h-[22px] flex-row items-center'>
        <Pressable
          testID='home-calorie-view'
          accessibilityRole='button'
          accessibilityLabel={`${title}: ${formatAmount(figure)} ${unit}`}
          accessibilityHint={
            hasEntries
              ? `Shows calories ${view === 'left' ? 'eaten' : otherName} instead`
              : undefined
          }
          disabled={!hasEntries}
          onPress={toggleView}
          hitSlop={8}
          className='-ml-1 flex-row items-center gap-1 rounded-sm px-1 active:opacity-60'
        >
          <CardTitle>{title}</CardTitle>
          {hasEntries ? (
            <Icon
              as={ChevronsUpDown}
              className='text-muted-foreground size-4'
              strokeWidth={2}
            />
          ) : null}
        </Pressable>
      </View>
    ),
    body: (
      <>
        <View className='gap-3'>
          <CalorieFigure view={view} figure={figure} unit={unit} />
          <CalorieBarView bar={calories.bar} view={view} />
        </View>
        <View className='gap-3'>
          <View className='flex-row items-start gap-4'>
            {columns.map(column => (
              <MacroColumnView
                key={column.metric}
                column={column}
                empty={noMacros}
              />
            ))}
          </View>
          <TargetRow
            label={calorieTargetLabel}
            menu={
              <TargetMenu
                testID='home-blocks-target-menu'
                accessibilityLabel='Blocks target options'
                items={[
                  {
                    label: 'Edit blocks target',
                    icon: Grid2x2,
                    testID: 'home-edit-blocks-target',
                    onPress: () => router.push('/targets'),
                  },
                ]}
              />
            }
          />
        </View>
      </>
    ),
  };
}
