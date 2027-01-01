import { useCallback, useEffect, useState, type ComponentProps } from 'react';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Portal } from '@rn-primitives/portal';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { ChevronDown } from 'lucide-react-native';
import { Image, Pressable, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeOut,
  ReduceMotion,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useCSSVariable, withUniwind } from 'uniwind';
import type { Slot } from '@workspace/shared/types/nutrition';
import { formatAmount } from '@/lib/format';
import {
  formatClock,
  isLocalDate,
  localDateAsDate,
  previousLocalDate,
} from '@/lib/local-date';
import { createStoredFlag } from '@/lib/stored-flag';
import { useToday } from '@/lib/use-today';
import {
  cardLayoutTransition,
  ExpandToggle,
  Screen,
  ScreenMessage,
} from '@/components/core';
import { Icon } from '@/components/ui/icon';
import { useDaySummarySection } from '@/features/analytics/day-summary-cards';
import { useDayData } from '@/features/day/day-data';
import { slotLabels } from '@/features/day/slots';
import { StickyDayCards } from '@/features/day/sticky-day-cards';
import {
  MacroBars,
  macroTotalsSpeech,
  rowStagger,
  useOpenEntry,
} from '@/features/entry/entry-table';
import { retryPendingEntry } from '@/features/log-food/pending-entries';
import {
  usePendingEntries,
  type PendingEntry,
  type PendingEntryFailure,
} from '@/features/log-food/pending-entries-store';
import { ShimmerText } from '@/features/log-food/shimmer-text';
import { CalendarSheet } from './calendar-sheet';
import { openCalendar } from './calendar-store';
import {
  logSlots,
  type FoodIllustration,
  type LogEntry,
  type LogSlot,
} from './day-log-model';

const dateFormat = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  month: 'short',
  day: 'numeric',
});

function dayTitle(localDate: string, today: string) {
  if (localDate === today) return 'Today';
  if (localDate === previousLocalDate(today)) return 'Yesterday';
  return dateFormat.format(localDateAsDate(localDate));
}

const ThumbnailIcon = withUniwind(MaterialCommunityIcons, {
  color: { fromClassName: 'className', styleProperty: 'color' },
});

const foodIllustrations = {
  meal: 'bowl-mix',
  drink: 'cup-water',
  coffee: 'coffee',
  snack: 'cookie',
  fruit: 'food-apple',
} satisfies Record<
  FoodIllustration,
  ComponentProps<typeof MaterialCommunityIcons>['name']
>;

function FoodThumbnail({
  illustration,
  photoUri,
}: {
  illustration: FoodIllustration;
  photoUri?: string;
}) {
  const [failedUri, setFailedUri] = useState<string>();
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility='no-hide-descendants'
      className='bg-secondary size-10 shrink-0 items-center justify-center overflow-hidden rounded-full'
    >
      <ThumbnailIcon
        name={foodIllustrations[illustration]}
        size={20}
        className='text-muted-foreground'
      />
      {photoUri && photoUri !== failedUri ? (
        <Image
          key={photoUri}
          source={{ uri: photoUri }}
          className='absolute inset-0 size-full'
          resizeMode='cover'
          onError={() => setFailedUri(photoUri)}
        />
      ) : null}
    </View>
  );
}

function EntryView({ entry, onOpen }: { entry: LogEntry; onOpen: () => void }) {
  const { title } = entry;
  const gramsText = formatAmount(Math.round(entry.grams));
  return (
    <Pressable
      accessibilityRole='button'
      accessibilityLabel={`${title}, ${gramsText} grams`}
      accessibilityHint='Opens the meal'
      onPress={onOpen}
      className='min-h-11 flex-row items-center gap-3 py-1 active:opacity-60'
    >
      <FoodThumbnail
        illustration={entry.illustration}
        photoUri={entry.photoUri}
      />
      <Text
        className='type-body-strong text-foreground min-w-0 flex-1'
        numberOfLines={2}
      >
        {title}
      </Text>
      <Text className='type-caption-sm text-muted-foreground shrink-0 tabular-nums'>
        {gramsText} g
      </Text>
    </Pressable>
  );
}

const pendingEntering = FadeIn.duration(250)
  .easing(Easing.bezier(0.23, 1, 0.32, 1))
  .reduceMotion(ReduceMotion.System);
const pendingExiting = FadeOut.duration(150).reduceMotion(ReduceMotion.System);

/** The line under a failed pending entry, for each cause. */
const pendingEntryFailureMessages = {
  storage: 'Phone storage is full',
  network: 'No connection',
  other: 'Retry',
} satisfies Record<PendingEntryFailure, string>;

/**
 * A pending entry. While the parse runs, the text shimmers. When the pending
 * entry fails, the row shows "!" in place of the food, the cause under the
 * text, and a Retry button, which sends it again. A tap on the rest of a
 * failed row opens Log food with the text and photos of the pending entry.
 */
function PendingEntryRow({ pending }: { pending: PendingEntry }) {
  const router = useRouter();
  const failed = pending.status === 'error';
  const label = pending.text || 'Meal photo';
  const failureMessage =
    pendingEntryFailureMessages[pending.failure ?? 'other'];
  return (
    <Animated.View
      entering={pendingEntering}
      exiting={pendingExiting}
      className='flex-row items-center gap-3'
    >
      <Pressable
        accessibilityRole={failed ? 'button' : undefined}
        accessibilityLabel={
          failed
            ? `Error logging ${label}. ${failureMessage}.`
            : `Reading ${label}`
        }
        accessibilityHint={failed ? 'Opens it to edit' : undefined}
        disabled={!failed}
        onPress={() =>
          router.push({
            pathname: '/log-food',
            params: {
              retry: pending.id,
              date: pending.localDate,
              slot: pending.slot,
            },
          })
        }
        className='min-h-11 min-w-0 flex-1 flex-row items-center gap-3 py-1 active:opacity-60'
      >
        {failed ? (
          <View
            accessibilityElementsHidden
            importantForAccessibility='no-hide-descendants'
            className='bg-destructive/15 size-10 shrink-0 items-center justify-center rounded-full'
          >
            <ThumbnailIcon
              name='exclamation-thick'
              size={20}
              className='text-destructive'
            />
          </View>
        ) : (
          <FoodThumbnail
            illustration='meal'
            photoUri={pending.photos[0]?.uri}
          />
        )}
        <View className='min-w-0 flex-1'>
          {failed ? (
            <>
              <Text
                className='type-body-strong text-foreground'
                numberOfLines={1}
              >
                {label}
              </Text>
              <Text
                className='type-caption-md text-muted-foreground'
                numberOfLines={1}
              >
                {failureMessage}
              </Text>
            </>
          ) : (
            <ShimmerText
              text={label}
              className='type-body-strong'
              numberOfLines={1}
            />
          )}
        </View>
      </Pressable>
      {failed ? (
        <Pressable
          accessibilityRole='button'
          accessibilityLabel={`Retry ${label}`}
          hitSlop={8}
          onPress={() => retryPendingEntry(pending.id)}
          className='bg-secondary h-8 shrink-0 items-center justify-center rounded-full px-3.5 active:scale-95 active:opacity-80'
        >
          <Text className='type-caption-md text-foreground'>Retry</Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );
}

function SlotHeading({ daySlot }: { daySlot: LogSlot }) {
  return (
    <View className='flex-row items-center gap-3'>
      <View className='min-w-0 flex-1 flex-row items-baseline gap-1'>
        <Text
          accessibilityRole='header'
          className='type-heading-md text-foreground min-w-0 shrink'
          numberOfLines={1}
        >
          {daySlot.label}
        </Text>
        {daySlot.time ? (
          <Text
            accessibilityLabel={daySlot.time}
            className='type-caption-sm text-muted-foreground shrink-0 tabular-nums'
          >
            · {daySlot.time}
          </Text>
        ) : null}
      </View>
      {daySlot.photoUri ? (
        <FoodThumbnail illustration='meal' photoUri={daySlot.photoUri} />
      ) : null}
    </View>
  );
}

const dateTitleEntering = FadeIn.duration(120).reduceMotion(
  ReduceMotion.System
);
const dateTitleExiting = FadeOut.duration(120).reduceMotion(
  ReduceMotion.System
);

/** Whether the slot cards show the bars of the slot, and the setter. */
type BarsState = {
  value: boolean;
  onChange: (value: boolean) => void;
};

const useShowBars = createStoredFlag('home.show-bars', true);

export function HomeScreen() {
  const router = useRouter();
  const foreground = useCSSVariable('--color-foreground') as string;
  const { date } = useLocalSearchParams<{ date?: string }>();
  const today = useToday();
  const localDate = isLocalDate(date) && date <= today ? date : today;
  const [showBars, setShowBars] = useShowBars();

  const selectDate = useCallback(
    (next: string) => {
      if (next <= today && next !== localDate) {
        router.setParams({ date: next === today ? undefined : next });
      }
    },
    [localDate, router, today]
  );

  return (
    <Screen testID='home-screen'>
      <StatusBar style='light' />
      <View className='flex-row items-center justify-between gap-3 px-4 pt-5 pb-3'>
        <DayTitle localDate={localDate} today={today} onSelect={selectDate} />
        <Pressable
          accessibilityRole='button'
          accessibilityLabel='Settings'
          testID='home-settings-button'
          onPress={() => router.push('/settings')}
          className='bg-soft-cloud size-11 shrink-0 items-center justify-center rounded-full active:opacity-70'
        >
          <Svg width={22} height={22} viewBox='0 0 24 24'>
            <Path
              fill={foreground}
              fillRule='evenodd'
              d='M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915ZM12 8.7a3.3 3.3 0 1 1 0 6.6 3.3 3.3 0 0 1 0-6.6Z'
            />
          </Svg>
        </Pressable>
      </View>
      <LogDay
        key={localDate}
        localDate={localDate}
        bars={{ value: showBars, onChange: setShowBars }}
      />
    </Screen>
  );
}

/**
 * The title of the day. A press opens the calendar to choose another day. The
 * calendar mounts in the root `PortalHost` when the JS thread is idle, or at
 * the first press.
 */
function DayTitle({
  localDate,
  today,
  onSelect,
}: {
  localDate: string;
  today: string;
  onSelect: (date: string) => void;
}) {
  const [calendarMounted, setCalendarMounted] = useState(false);
  useEffect(() => {
    const idle = requestIdleCallback(() => setCalendarMounted(true));
    return () => cancelIdleCallback(idle);
  }, []);
  const title = dayTitle(localDate, today);
  return (
    <>
      <Pressable
        accessibilityRole='button'
        accessibilityLabel={title}
        accessibilityHint='Opens the calendar to choose a day'
        testID='home-date-picker'
        onPress={() => {
          setCalendarMounted(true);
          openCalendar();
        }}
        className='min-h-11 min-w-0 shrink flex-row items-center gap-2 self-start active:opacity-60'
      >
        <Animated.Text
          key={localDate}
          entering={dateTitleEntering}
          exiting={dateTitleExiting}
          className='type-heading-xl text-foreground shrink'
        >
          {title}
        </Animated.Text>
        <Icon as={ChevronDown} className='text-muted-foreground size-6' />
      </Pressable>
      {calendarMounted ? (
        <Portal name='log-calendar'>
          <CalendarSheet
            localDate={localDate}
            today={today}
            onSelect={onSelect}
          />
        </Portal>
      ) : null}
    </>
  );
}

function LogDay({ localDate, bars }: { localDate: string; bars: BarsState }) {
  const day = useDayData(localDate);
  const reading = day.sessionPending || Boolean(day.userId && day.isPending);
  useEffect(() => {
    if (!reading) SplashScreen.hide();
  }, [reading]);
  if (reading) {
    return (
      <ScreenMessage
        testID='home-loading'
        title='Opening the log…'
        description='Your meals are read from this device.'
      />
    );
  }

  if (day.error || !day.data || !day.userId) {
    return (
      <ScreenMessage
        testID='home-error'
        title='The log could not be read.'
        description='The local record remains on this device. Try opening it again.'
        actionLabel='Try again'
        onAction={() => day.refetch()}
      />
    );
  }

  return <LogDayContent userId={day.userId} data={day.data} bars={bars} />;
}

function LogDayContent({
  userId,
  data,
  bars,
}: {
  userId: string;
  data: NonNullable<ReturnType<typeof useDayData>['data']>;
  bars: BarsState;
}) {
  const openEntry = useOpenEntry();

  const summary = useDaySummarySection(data);
  const daySlots = logSlots(data.dayLog);
  const { calories, ...macroTargets } = data.targets;
  const targets = { kcal: calories, ...macroTargets };

  const slotsHeader = (
    <View className='flex-row items-center justify-between gap-3 pt-3 pr-4 pb-2'>
      <Text
        accessibilityRole='header'
        className='font-body-semibold text-foreground text-[20px] leading-[26px] tracking-[-0.3px]'
      >
        Meals
      </Text>
      {daySlots.length > 0 ? (
        <ExpandToggle
          testID='home-bars-toggle'
          accessibilityLabel='Show bars'
          value={bars.value}
          onChange={bars.onChange}
        />
      ) : null}
    </View>
  );

  const pendingEntries = usePendingEntries(state => state.entries).filter(
    pending =>
      pending.userId === userId && pending.localDate === data.dayLog.localDate
  );
  const cardSlots = new Set(daySlots.map(daySlot => daySlot.slot));
  const pendingEntriesOf = (slot: Slot) =>
    pendingEntries.filter(pending => pending.slot === slot);
  const lonePendingEntries = pendingEntries.filter(
    pending => !cardSlots.has(pending.slot)
  );
  const revealed = pendingEntries
    .filter(pending => pending.status === 'parsing')
    .at(-1);
  const revealKey = revealed
    ? cardSlots.has(revealed.slot)
      ? `slot-${revealed.slot}`
      : `pending-${revealed.id}`
    : undefined;

  const slotSections = daySlots.map((daySlot, index) => ({
    key: `slot-${daySlot.slot}`,
    before: index === 0 ? slotsHeader : undefined,
    title: <SlotHeading daySlot={daySlot} />,
    headingClassName: 'pb-2',
    bodyClassName: 'gap-3',
    body: (
      <>
        <Animated.View layout={cardLayoutTransition} className='gap-1'>
          {daySlot.entries.map(entry => (
            <Animated.View key={entry.id} layout={cardLayoutTransition}>
              <EntryView
                entry={entry}
                onOpen={() => void openEntry(entry.id)}
              />
            </Animated.View>
          ))}
          {pendingEntriesOf(daySlot.slot).map(pending => (
            <PendingEntryRow key={pending.id} pending={pending} />
          ))}
        </Animated.View>
        {bars.value ? (
          <Animated.View
            layout={cardLayoutTransition}
            accessible
            accessibilityLabel={macroTotalsSpeech(daySlot.totals)}
            className='border-border border-t pt-3'
          >
            <MacroBars
              total={daySlot.totals}
              max={targets}
              growDelay={index * rowStagger}
            />
          </Animated.View>
        ) : null}
      </>
    ),
  }));

  const pendingSections = lonePendingEntries.map((pending, index) => ({
    key: `pending-${pending.id}`,
    before: daySlots.length === 0 && index === 0 ? slotsHeader : undefined,
    title: (
      <View className='min-w-0 flex-row items-baseline gap-1'>
        <Text
          accessibilityRole='header'
          className='type-heading-md text-foreground min-w-0 shrink'
          numberOfLines={1}
        >
          {slotLabels[pending.slot]}
        </Text>
        <Text
          accessibilityLabel={formatClock(pending.consumedAt)}
          className='type-caption-sm text-muted-foreground shrink-0 tabular-nums'
        >
          · {formatClock(pending.consumedAt)}
        </Text>
      </View>
    ),
    headingClassName: 'pb-2',
    bodyClassName: 'gap-2 pb-3',
    body: <PendingEntryRow pending={pending} />,
  }));

  return (
    <StickyDayCards
      layoutTransition={cardLayoutTransition}
      revealKey={revealKey}
      sections={[
        { key: 'summary', ...summary },
        ...(slotSections.length + pendingSections.length > 0
          ? [...slotSections, ...pendingSections]
          : [
              {
                key: 'slots-empty',
                before: slotsHeader,
                title: (
                  <Text
                    testID='home-empty'
                    className='type-caption-md text-muted-foreground pt-4 text-left'
                  >
                    No meals logged
                  </Text>
                ),
                body: null,
              },
            ]),
      ]}
    />
  );
}
