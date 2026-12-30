import {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react-native';
import { BackHandler, Pressable, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';
import { localDateAsDate, toLocalDateKey } from '@/lib/local-date';
import { pageSpring, projectSwipe, rubberband } from '@/lib/page-motion';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/icon';
import { useCalendarTargetStatuses } from '@/features/day/day-data';
import type { CalorieTargetStatus } from '@/features/targets/model';
import {
  calendarDrag,
  calendarProgress,
  closeCalendar,
  hideCalendar,
  useCalendarSheet,
} from './calendar-store';

const futureStretchLimit = 0.5;
/** The distance, in px, that the calendar sheet slides in from. */
const SLIDE_DISTANCE = 500;
/** A downward drag longer than this, in px, closes the sheet on release. */
const DRAG_CLOSE_DISTANCE = 80;
/** A downward fling faster than this, in px/s, closes the sheet on release. */
const DRAG_CLOSE_VELOCITY = 800;
/** The time after the mount before the months next to the active month mount. */
const NEIGHBOR_DELAY_MS = 400;
const weekdayLabels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const monthLabel = new Intl.DateTimeFormat('en-US', {
  month: 'long',
  year: 'numeric',
});
const fullDateLabel = new Intl.DateTimeFormat('en-US', { dateStyle: 'full' });

const targetDots: Record<
  CalorieTargetStatus,
  { color: string; label: string }
> = {
  met: { color: 'bg-success', label: 'Calorie target met' },
  over: { color: 'bg-destructive', label: 'Over calorie target' },
  under: { color: 'bg-yellow-500', label: 'Under calorie target' },
};

function monthIndex(date: Date) {
  return date.getFullYear() * 12 + date.getMonth();
}

function calendarDate(index: number, day = 1) {
  const year = Math.floor(index / 12);
  const date = new Date(2000, 0, 1, 12);
  date.setFullYear(year, index - year * 12, day);
  return date;
}

const MonthGrid = memo(function MonthGrid({
  index,
  width,
  position,
  active,
  open,
  localDate,
  today,
  onSelect,
}: {
  index: number;
  width: number;
  position: SharedValue<number>;
  active: boolean;
  open: boolean;
  localDate: string;
  today: string;
  onSelect: (date: string) => void;
}) {
  const month = calendarDate(index);
  const firstColumn = (month.getDay() + 6) % 7;
  const lastDay = calendarDate(index + 1, 0);
  const start = toLocalDateKey(month);
  const end = toLocalDateKey(lastDay);
  const year = Math.floor(index / 12);
  const monthPart = String(index - year * 12 + 1).padStart(2, '0');
  const { data: statuses } = useCalendarTargetStatuses(
    start,
    end < today ? end : today,
    open
  );
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: (index - position.get()) * width }],
  }));

  return (
    <Animated.View
      className={active ? undefined : 'absolute inset-0'}
      style={style}
      pointerEvents={active ? 'auto' : 'none'}
      accessibilityElementsHidden={!active}
      importantForAccessibility={active ? 'auto' : 'no-hide-descendants'}
    >
      {Array.from({ length: 6 }, (_, week) => (
        <View key={week} className='min-h-[52px] flex-row'>
          {weekdayLabels.map((_, column) => {
            const day = week * 7 + column - firstColumn + 1;
            if (day < 1 || day > lastDay.getDate()) {
              return <View key={column} className='flex-1' />;
            }
            const dateKey = `${year}-${monthPart}-${String(day).padStart(2, '0')}`;
            const selected = dateKey === localDate;
            const disabled = dateKey > today;
            const status = statuses?.[dateKey];
            const dot = status ? targetDots[status] : undefined;
            const label = active
              ? fullDateLabel.format(calendarDate(index, day))
              : undefined;
            return (
              <Pressable
                key={column}
                accessibilityRole='button'
                accessibilityLabel={dot ? `${label}. ${dot.label}` : label}
                accessibilityState={{ selected, disabled }}
                disabled={disabled}
                testID={active ? `home-date-${dateKey}` : undefined}
                onPress={() => onSelect(dateKey)}
                className='min-h-11 flex-1 items-center justify-center active:opacity-60 disabled:opacity-30'
              >
                <View
                  className={cn(
                    'min-h-12 w-9 max-w-full items-center justify-center gap-0.5 rounded-md',
                    selected
                      ? 'bg-primary'
                      : dateKey === today && 'border-border border'
                  )}
                >
                  <Text
                    numberOfLines={1}
                    className={cn(
                      'type-body-strong tabular-nums',
                      selected ? 'text-primary-foreground' : 'text-foreground'
                    )}
                  >
                    {day}
                  </Text>
                  {dot ? (
                    <View className={cn('size-1.5 rounded-full', dot.color)} />
                  ) : (
                    <View className='size-1.5' />
                  )}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </Animated.View>
  );
});

/**
 * The calendar of the Log screen, in a sheet over the whole app. It stays
 * mounted while it is closed, so `openCalendar` only starts the slide. A pick
 * calls `onSelect` and hides the sheet at once. The sheet shows the month of
 * `localDate` again when it closes or when `localDate` changes.
 */
export function CalendarSheet({
  localDate,
  today,
  onSelect,
}: {
  localDate: string;
  today: string;
  onSelect: (date: string) => void;
}) {
  const open = useCalendarSheet(state => state.open);
  const { bottom } = useSafeAreaInsets();
  const [index, setIndex] = useState(() =>
    monthIndex(localDateAsDate(localDate))
  );
  const requestedIndex = useRef(index);
  const selectMonth = useCallback((month: number) => {
    requestedIndex.current = month;
    setIndex(month);
  }, []);
  const resetKey = `${open}|${localDate}`;
  const [seenResetKey, setSeenResetKey] = useState(resetKey);
  if (resetKey !== seenResetKey) {
    setSeenResetKey(resetKey);
    if (!open) selectMonth(monthIndex(localDateAsDate(localDate)));
  }
  const [width, setWidth] = useState(0);
  const currentMonth = monthIndex(localDateAsDate(today));
  const canGoForward = index < currentMonth;
  const position = useSharedValue(index);
  const start = useSharedValue(index);
  const futureDragRange = useSharedValue(1);
  const reduceMotion = useReducedMotion();

  useLayoutEffect(() => {
    if (!open) position.set(index);
  }, [index, open, position]);

  const showMonth = (month: number) => {
    const target = Math.min(currentMonth, month);
    requestedIndex.current = target;
    position.set(reduceMotion ? target : withSpring(target, pageSpring));
    // Reanimated starts a spring that is set from the JS thread only after the
    // current JS task (see `showPage`). A render in the same task delays it.
    requestAnimationFrame(() => setIndex(requestedIndex.current));
  };

  useEffect(() => {
    if (!open) return;
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        closeCalendar();
        return true;
      }
    );
    return () => subscription.remove();
  }, [open]);

  const drag = useMemo(
    () =>
      Gesture.Pan()
        .activeOffsetY(10)
        .failOffsetY(-10)
        .failOffsetX([-16, 16])
        .onUpdate(event => {
          calendarDrag.set(Math.max(0, event.translationY));
        })
        .onEnd(event => {
          if (
            event.translationY > DRAG_CLOSE_DISTANCE ||
            event.velocityY > DRAG_CLOSE_VELOCITY
          ) {
            scheduleOnRN(closeCalendar);
          } else {
            calendarDrag.set(
              withSpring(0, {
                duration: 300,
                dampingRatio: 1,
                velocity: event.velocityY,
              })
            );
          }
        }),
    []
  );

  const rootStyle = useAnimatedStyle(() => ({
    opacity: calendarProgress.get() > 0 ? 1 : 0,
    paddingBottom: bottom,
  }));
  const backdropStyle = useAnimatedStyle(() => ({
    opacity: calendarProgress.get(),
  }));
  const sheetStyle = useAnimatedStyle(() => ({
    transform: [
      {
        translateY:
          (1 - calendarProgress.get()) * SLIDE_DISTANCE + calendarDrag.get(),
      },
    ],
  }));

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(width > 0)
        .activeOffsetX([-16, 16])
        .failOffsetY([-12, 12])
        .onStart(({ translationX }) => {
          cancelAnimation(position);
          const range = Math.max(1, width - Math.abs(translationX)) / width;
          futureDragRange.set(range);
          const current = position.get();
          const stretch = current - currentMonth;
          const raw =
            stretch > 0
              ? currentMonth +
                range *
                  (1 - Math.sqrt(Math.max(0, 1 - stretch / futureStretchLimit)))
              : current;
          start.set(raw + translationX / width);
        })
        .onUpdate(({ translationX }) => {
          if (reduceMotion) return;
          const raw = start.get() - translationX / width;
          const first = index - 1;
          const last = Math.min(currentMonth, index + 1);
          if (raw < first) {
            position.set(first + rubberband(raw - first, 1));
          } else if (raw > currentMonth) {
            const progress = Math.min(
              (raw - currentMonth) / futureDragRange.get(),
              1
            );
            position.set(
              currentMonth + futureStretchLimit * progress * (2 - progress)
            );
          } else {
            position.set(Math.min(raw, last));
          }
        })
        .onEnd(({ translationX, velocityX }, success) => {
          const projected =
            start.get() - (translationX + projectSwipe(velocityX)) / width;
          const destination = success
            ? Math.min(
                currentMonth,
                index + 1,
                Math.max(index - 1, Math.round(projected))
              )
            : index;
          const velocity = success ? -velocityX / width : 0;
          const atFutureEdge =
            position.get() > currentMonth && destination === currentMonth;
          position.set(
            reduceMotion
              ? destination
              : withSpring(destination, {
                  ...pageSpring,
                  velocity: atFutureEdge ? Math.min(0, velocity) : velocity,
                })
          );
          if (destination !== index) scheduleOnRN(selectMonth, destination);
        }),
    [
      currentMonth,
      futureDragRange,
      index,
      position,
      reduceMotion,
      selectMonth,
      start,
      width,
    ]
  );

  const handlers = useRef({ onSelect });
  handlers.current = { onSelect };
  const select = useCallback((date: string) => {
    hideCalendar();
    handlers.current.onSelect(date);
  }, []);

  const [neighborsShown, setNeighborsShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setNeighborsShown(true), NEIGHBOR_DELAY_MS);
    return () => clearTimeout(timer);
  }, []);

  const pages =
    width > 0 && neighborsShown
      ? [index - 1, index, ...(canGoForward ? [index + 1] : [])]
      : [index];

  return (
    <Animated.View
      pointerEvents={open ? 'auto' : 'none'}
      accessibilityElementsHidden={!open}
      importantForAccessibility={open ? 'auto' : 'no-hide-descendants'}
      className='absolute inset-0 justify-end'
      style={rootStyle}
    >
      <Animated.View className='absolute inset-0' style={backdropStyle}>
        <Pressable
          accessibilityLabel='Close the calendar'
          onPress={closeCalendar}
          className='bg-overlay flex-1'
        />
      </Animated.View>
      <GestureDetector gesture={drag}>
        <Animated.View style={sheetStyle} className='pb-4'>
          <View className='bg-raised mx-3 overflow-hidden rounded-2xl'>
            <View
              accessibilityViewIsModal
              onAccessibilityEscape={closeCalendar}
              testID='home-calendar'
              className='p-4'
            >
              <View className='mb-3 flex-row items-center justify-between gap-3'>
                <Text
                  accessibilityRole='header'
                  accessibilityLiveRegion='polite'
                  className='type-heading-lg text-foreground min-w-0 flex-1'
                >
                  {monthLabel.format(calendarDate(index))}
                </Text>
                <View className='flex-row gap-2'>
                  <Pressable
                    accessibilityRole='button'
                    accessibilityLabel='Previous month'
                    onPress={() => showMonth(requestedIndex.current - 1)}
                    className='bg-control size-11 items-center justify-center rounded-full active:opacity-60'
                  >
                    <Icon as={ChevronLeft} className='text-foreground size-5' />
                  </Pressable>
                  <Pressable
                    accessibilityRole='button'
                    accessibilityLabel='Next month'
                    accessibilityState={{ disabled: !canGoForward }}
                    disabled={!canGoForward}
                    onPress={() => showMonth(requestedIndex.current + 1)}
                    className='bg-control size-11 items-center justify-center rounded-full active:opacity-60 disabled:opacity-30'
                  >
                    <Icon
                      as={ChevronRight}
                      className='text-foreground size-5'
                    />
                  </Pressable>
                </View>
              </View>

              <View
                accessibilityElementsHidden
                importantForAccessibility='no-hide-descendants'
                className='mb-1 flex-row'
              >
                {weekdayLabels.map((label, column) => (
                  <Text
                    key={column}
                    className='type-label-caps text-muted-foreground flex-1 text-center'
                  >
                    {label}
                  </Text>
                ))}
              </View>

              <GestureDetector gesture={pan}>
                <View
                  className='overflow-hidden'
                  onLayout={event => setWidth(event.nativeEvent.layout.width)}
                >
                  {pages.map(page => (
                    <MonthGrid
                      key={page}
                      index={page}
                      width={width}
                      position={position}
                      active={page === index}
                      open={open}
                      localDate={localDate}
                      today={today}
                      onSelect={select}
                    />
                  ))}
                </View>
              </GestureDetector>

              <Pressable
                accessibilityRole='button'
                testID='home-back-to-today'
                onPress={() => select(today)}
                className='bg-control mt-3 min-h-11 items-center justify-center self-center rounded-full px-4 active:opacity-70'
              >
                <Text className='type-body-strong text-foreground'>
                  Back to Today
                </Text>
              </Pressable>
            </View>
          </View>
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}
