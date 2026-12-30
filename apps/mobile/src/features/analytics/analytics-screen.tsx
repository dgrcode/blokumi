import { useState } from 'react';
import { StatusBar } from 'expo-status-bar';
import { Pressable, Text, View } from 'react-native';
import Animated, {
  Easing,
  LinearTransition,
  ReduceMotion,
} from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';
import type { NutritionTargets } from '@workspace/shared/types/nutrition';
import { toLocalDateKey } from '@/lib/local-date';
import { cn } from '@/lib/utils';
import {
  CardTitle,
  leftClass,
  macroStyles,
  Screen,
  ScreenMessage,
  widthClass,
} from '@/components/core';
import { useDayData, useWeekBeforeData } from '@/features/day/day-data';
import {
  StickyDayCards,
  type DaySection,
} from '@/features/day/sticky-day-cards';
import {
  weekSummary,
  type WeekSummary,
  type WeekTabKey,
} from './analytics-model';

const chartFills: Record<WeekTabKey, string> = {
  total: 'bg-data-calories',
  protein: macroStyles.protein.fill,
  carbohydrate: macroStyles.carbohydrate.fill,
  fat: macroStyles.fat.fill,
};

function Header() {
  return (
    <Text
      accessibilityRole='header'
      testID='analytics-title'
      className='type-heading-xl text-foreground'
    >
      Analytics
    </Text>
  );
}

/** A vertical dashed line the full height of its parent. */
function DashedRule() {
  const color = useCSSVariable('--color-muted-foreground') as string;
  return (
    <Svg width={2} height='100%'>
      <Line
        x1={1}
        y1={0}
        x2={1}
        y2='100%'
        stroke={color}
        strokeWidth={1.5}
        strokeDasharray='4 4'
      />
    </Svg>
  );
}

const weekChartTransition = LinearTransition.duration(150)
  .easing(Easing.bezier(0.77, 0, 0.175, 1))
  .reduceMotion(ReduceMotion.System);

function useWeekSection(week: WeekSummary): DaySection {
  const [selectedTab, setSelectedTab] = useState<WeekTabKey>('total');
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  if (week.loggedDays === 0) {
    return {
      title: <CardTitle>7-Day Average</CardTitle>,
      body: (
        <Text className='type-body-md text-muted-foreground'>
          No food logged in the past 7 days.
        </Text>
      ),
    };
  }

  const tab = week.tabs.find(item => item.key === selectedTab) ?? week.tabs[0]!;
  const fill = chartFills[tab.key];
  const day = tab.rows.find(row => row.localDate === selectedDay);
  const focus = day ? day.value : tab.average;

  return {
    title: (
      <CardTitle numberOfLines={1}>
        {day ? day.dayLabel : '7-Day Average'}
      </CardTitle>
    ),
    body: (
      <>
        <View
          accessibilityRole='tablist'
          className='bg-control flex-row gap-0.5 rounded-full p-0.5'
        >
          {week.tabs.map(item => {
            const active = item.key === tab.key;
            return (
              <Pressable
                key={item.key}
                accessibilityRole='tab'
                accessibilityState={{ selected: active }}
                onPress={() => setSelectedTab(item.key)}
                className={cn(
                  'h-[30px] flex-1 items-center justify-center rounded-full',
                  active && 'bg-control-active'
                )}
              >
                <Text
                  className={cn(
                    'text-foreground text-[13px]',
                    active ? 'font-body-semibold' : 'font-body-medium'
                  )}
                >
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View className='flex-row flex-wrap items-baseline gap-x-1.5 gap-y-1'>
          <Text className='font-body-semibold text-foreground text-[40px] leading-[44px] tracking-[-1px] tabular-nums'>
            {focus === null ? '—' : tab.format(focus)}
          </Text>
          {focus !== null ? (
            <Text className='font-body-semibold text-muted-foreground text-[15px]'>
              {tab.unit}
            </Text>
          ) : day ? (
            <Text className='type-body-md text-muted-foreground text-[13px] leading-[18px]'>
              No entries
            </Text>
          ) : null}
        </View>

        <View className='relative -mx-2 pt-[22px]'>
          {tab.rows.map(row => {
            const missing = row.value === null;
            const selected = row === day;
            const dimmed = day !== undefined && !selected;
            const valueLabel =
              row.value === null
                ? 'no entries'
                : `${row.valueText} ${tab.unit}`;
            return (
              <Pressable
                key={row.localDate}
                accessibilityRole='button'
                accessibilityState={{ selected }}
                accessibilityLabel={`${row.dayLabel}: ${valueLabel}`}
                onPress={() =>
                  setSelectedDay(current =>
                    current === row.localDate ? null : row.localDate
                  )
                }
                className={cn(
                  'min-h-11 flex-row items-center gap-3 rounded-lg px-2',
                  selected && 'bg-control'
                )}
              >
                <Text
                  className={cn(
                    'font-body-medium w-7 text-[15px]',
                    selected ? 'text-foreground' : 'text-muted-foreground',
                    dimmed && 'opacity-40'
                  )}
                >
                  {row.day}
                </Text>
                <View className='min-w-0 flex-1'>
                  {missing ? null : (
                    <View
                      className={cn(
                        'bg-control relative h-2.5 overflow-hidden rounded-full',
                        dimmed && 'opacity-40'
                      )}
                    >
                      <Animated.View
                        layout={weekChartTransition}
                        className={cn(
                          'absolute inset-y-0 left-0 rounded-full',
                          fill,
                          widthClass(row.fill)
                        )}
                      />
                    </View>
                  )}
                </View>
                <Text
                  className={cn(
                    'w-16 text-right leading-5 tabular-nums',
                    missing
                      ? 'font-body text-muted-foreground text-[13px]'
                      : 'font-body-semibold text-foreground text-[17px]',
                    dimmed && 'opacity-40'
                  )}
                >
                  {row.valueText}
                </Text>
              </Pressable>
            );
          })}

          <View
            pointerEvents='none'
            className='absolute inset-0 flex-row gap-3 px-2'
          >
            <View className='w-7' />
            <View className='relative flex-1'>
              <Animated.View
                collapsable={false}
                layout={weekChartTransition}
                className={cn(
                  'absolute inset-y-0 w-0',
                  leftClass(tab.targetFraction)
                )}
              >
                <View className='absolute top-0 -left-12 w-24 items-center'>
                  <Text className='font-body-semibold text-muted-foreground text-[11px] leading-[14px] tracking-[0.22px] uppercase tabular-nums'>
                    Target {tab.format(tab.target)}
                  </Text>
                </View>
                <View className='absolute top-[18px] bottom-1 -left-px'>
                  <DashedRule />
                </View>
              </Animated.View>
            </View>
            <View className='w-16' />
          </View>
        </View>
      </>
    ),
  };
}

export function AnalyticsScreen() {
  const localDate = toLocalDateKey(new Date());
  const day = useDayData(localDate);
  const weekQuery = useWeekBeforeData(localDate);
  const dayData = day.data;
  const weekData = weekQuery.data;

  if (
    day.sessionPending ||
    (day.userId && (day.isPending || weekQuery.isPending))
  ) {
    return (
      <Screen testID='analytics-screen'>
        <StatusBar style='light' />
      </Screen>
    );
  }

  if (day.error || weekQuery.error || !dayData || !weekData) {
    return (
      <Screen testID='analytics-screen'>
        <StatusBar style='light' />
        <View className='px-4 pt-5'>
          <Header />
        </View>
        <ScreenMessage
          testID='analytics-error'
          title='Analytics could not be read.'
          description='The local database is still intact. Try reading it again.'
          actionLabel='Try again'
          onAction={() => {
            void day.refetch();
            void weekQuery.refetch();
          }}
        />
      </Screen>
    );
  }

  return (
    <Screen testID='analytics-screen'>
      <StatusBar style='light' />
      <AnalyticsCards targets={dayData.targets} weekData={weekData} />
    </Screen>
  );
}

function AnalyticsCards({
  targets,
  weekData,
}: {
  targets: NutritionTargets;
  weekData: NonNullable<ReturnType<typeof useWeekBeforeData>['data']>;
}) {
  const week = weekSummary(weekData, targets);
  const average = useWeekSection(week);

  return (
    <>
      <View className='px-4 pt-5 pb-3'>
        <Header />
      </View>
      <StickyDayCards
        sections={[{ key: 'average', ...average }]}
        allowFinalHeadingToPin
      />
    </>
  );
}
