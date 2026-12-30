import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { and, eq, inArray, like, notExists } from 'drizzle-orm';
import { Redirect, router } from 'expo-router';
import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import type { Slot } from '@workspace/shared/types/nutrition';
import { useSession } from '@/lib/auth';
import {
  localDateAsDate,
  previousLocalDate,
  toLocalDateKey,
} from '@/lib/local-date';
import {
  BackButton,
  ButtonPrimary,
  ButtonSecondary,
  Screen,
  ScrollTitleBar,
  useScrollTitle,
} from '@/components/core';
import { db } from '@/db';
import { createEntryWithProducts } from '@/db/queries';
import { getLoggedDayNutrition } from '@/db/queries/read-models';
import { getTargetsInRange } from '@/db/queries/targets';
import { entries, entryProducts, productEvents, products } from '@/db/schema';
import {
  ensureMockProducts,
  foods,
  mockProductId,
  type Food,
} from '@/features/dev/mock-data';
import { dailyTargets } from '@/features/targets/model';

/**
 * Development only. Fills the last 30 days with sample entries. Each row that it
 * writes has an id that starts with `mock-`, and "Remove" deletes the rows with
 * that prefix. All rows stay in the on-device database.
 */

const mockPrefix = 'mock-';

type Dish = { title: string; entryProducts: [Food, number][] };
type MockSlot = { slot: Slot; hour: number; dishes: Dish[] };

const breakfasts: Dish[] = [
  {
    title: 'Yogurt with oats and banana',
    entryProducts: [
      ['yogurt', 200],
      ['oats', 50],
      ['banana', 100],
    ],
  },
  {
    title: 'Eggs on toast',
    entryProducts: [
      ['egg', 120],
      ['toast', 80],
    ],
  },
];
const lunches: Dish[] = [
  {
    title: 'Chicken and rice bowl',
    entryProducts: [
      ['chicken', 180],
      ['rice', 220],
      ['oil', 10],
    ],
  },
  {
    title: 'Lentil stew with toast',
    entryProducts: [
      ['lentils', 400],
      ['toast', 60],
    ],
  },
];
const dinners: Dish[] = [
  {
    title: 'Salmon with sweet potato',
    entryProducts: [
      ['salmon', 170],
      ['sweetPotato', 250],
      ['oil', 10],
    ],
  },
  {
    title: 'Pasta with tomato sauce',
    entryProducts: [
      ['pasta', 300],
      ['tomato', 120],
      ['oil', 10],
    ],
  },
];
const snacks: Dish[] = [
  { title: 'Almonds', entryProducts: [['almonds', 30]] },
  { title: 'Apple', entryProducts: [['apple', 180]] },
];
const pizza: Dish = {
  title: 'Pizza margherita',
  entryProducts: [['pizza', 450]],
};
const chocolate: Dish = {
  title: 'Dark chocolate',
  entryProducts: [['chocolate', 25]],
};

/**
 * The calories of each day as a share of the target of that day, oldest first,
 * ending yesterday. `null` is a day with no entries. Each value is at least 1%
 * from the ±5% limit of the calendar.
 */
const dayRatios: (number | null)[] = [
  0.99,
  1.07,
  1.23,
  1.14,
  0.975,
  1.015,
  0.86,
  1.005,
  0.97,
  1.095,
  null,
  0.995,
  1.03,
  0.96,
  1.04,
  0.93,
  1.06,
  1.025,
  0.98,
  1.01,
  0.725,
  0.805,
  0.985,
  1.31,
  null,
  null,
  1.02,
  0.99,
  1.035,
  0.965,
];

function dishKcal(dish: Dish) {
  return dish.entryProducts.reduce(
    (total, [food, grams]) => total + (foods[food][1] * grams) / 100,
    0
  );
}

function dayMenu(index: number, ratio: number): MockSlot[] {
  const treat = ratio > 1.1;
  const light = ratio < 0.9;
  const daySlots: MockSlot[] = [
    { slot: 'breakfast', hour: 8, dishes: [breakfasts[index % 2]!] },
    { slot: 'lunch', hour: 14, dishes: [lunches[(index + 1) % 2]!] },
    {
      slot: 'dinner',
      hour: 21,
      dishes: [treat ? pizza : dinners[index % 2]!],
    },
  ];
  if (!light) {
    daySlots.splice(1, 0, {
      slot: 'mid_morning',
      hour: 11,
      dishes: [snacks[index % 2]!],
    });
  }
  if (treat) {
    daySlots.push({ slot: 'late_evening', hour: 23, dishes: [chocolate] });
  }
  return daySlots;
}

function endOfDay(localDate: string) {
  const end = localDateAsDate(localDate);
  end.setHours(23, 59, 59, 999);
  return end;
}

function addMockMonth(userId: string, today: string) {
  const prefix = `${mockPrefix}${userId}-`;
  const dates: string[] = [];
  let date = today;
  for (let i = 0; i < dayRatios.length; i += 1) {
    date = previousLocalDate(date);
    dates.unshift(date);
  }
  const first = dates[0]!;
  const last = dates[dates.length - 1]!;

  const logged = getLoggedDayNutrition(db, {
    userId,
    startLocalDate: first,
    endLocalDate: last,
  });
  const targets = getTargetsInRange(db, {
    userId,
    start: endOfDay(first),
    end: endOfDay(last),
  });
  const fallbackTarget = dailyTargets(undefined).calories;

  ensureMockProducts(userId, prefix);

  let added = 0;
  for (const [index, localDate] of dates.entries()) {
    const ratio = dayRatios[index];
    if (ratio == null || logged.has(localDate)) continue;

    const at = endOfDay(localDate);
    const target =
      targets.find(row => row.effectiveFrom <= at)?.calories ?? fallbackTarget;
    const menu = dayMenu(index, ratio);
    const menuKcal = menu
      .flatMap(daySlot => daySlot.dishes)
      .reduce((total, dish) => total + dishKcal(dish), 0);
    const scale = (target * ratio) / menuKcal;

    for (const daySlot of menu) {
      const consumedAt = localDateAsDate(localDate);
      consumedAt.setHours(daySlot.hour, 0, 0, 0);
      for (const [dishIndex, dish] of daySlot.dishes.entries()) {
        const entryId = `${prefix}entry-${localDate}-${daySlot.slot}-${dishIndex}`;
        createEntryWithProducts(db, {
          entry: {
            id: entryId,
            userId,
            localDate,
            slot: daySlot.slot,
            title: dish.title,
            consumedAt,
            method: 'pick',
          },
          entryProducts: dish.entryProducts.map(([food, grams], sortOrder) => ({
            id: `${entryId}-${sortOrder}`,
            productId: mockProductId(prefix, food),
            amountGrams: Math.max(1, Math.round(grams * scale)),
            sortOrder,
          })),
        });
      }
    }
    added += 1;
  }
  return added;
}

function removeMockData(userId: string) {
  const mock = `${mockPrefix}%`;
  db.transaction(tx => {
    const mockEntries = and(eq(entries.userId, userId), like(entries.id, mock));
    tx.delete(entryProducts)
      .where(
        inArray(
          entryProducts.entryId,
          tx.select({ id: entries.id }).from(entries).where(mockEntries)
        )
      )
      .run();
    tx.delete(entries).where(mockEntries).run();

    const unusedMockProducts = and(
      eq(products.userId, userId),
      like(products.id, mock),
      notExists(
        tx
          .select({ id: entryProducts.id })
          .from(entryProducts)
          .where(eq(entryProducts.productId, products.id))
      )
    );
    tx.delete(productEvents)
      .where(
        inArray(
          productEvents.productId,
          tx
            .select({ id: products.id })
            .from(products)
            .where(unusedMockProducts)
        )
      )
      .run();
    tx.delete(products).where(unusedMockProducts).run();
  });
}

function LocalDatabase() {
  const { scrollY, onScroll } = useScrollTitle();
  const session = useSession();
  const userId = session.data?.user.id;
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string>();

  const run = async (action: () => string) => {
    setBusy(true);
    try {
      setMessage(action());
      await queryClient.invalidateQueries();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : String(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View className='flex-1'>
        <Animated.ScrollView
          className='flex-1'
          contentContainerClassName='gap-4 px-4 pt-24 pb-10'
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          <View className='gap-4'>
            <Text className='type-body-md text-muted-foreground'>
              Adds meals to the 30 days before today, sized to your calorie
              target. Days with entries stay as they are. Only this device
              changes.
            </Text>
            <View className='gap-2'>
              <ButtonPrimary
                label='Add mock month'
                disabled={busy || !userId}
                onPress={() =>
                  void run(() => {
                    const days = addMockMonth(
                      userId!,
                      toLocalDateKey(new Date())
                    );
                    return `Added ${days} days of meals.`;
                  })
                }
              />
              <ButtonSecondary
                label='Remove mock data'
                disabled={busy || !userId}
                onPress={() =>
                  void run(() => {
                    if (!userId) return 'Sign in first.';
                    removeMockData(userId);
                    return 'Mock data removed.';
                  })
                }
              />
            </View>
          </View>
          {!userId ? (
            <Text className='type-caption-md text-muted-foreground text-center'>
              Sign in first.
            </Text>
          ) : null}
          {message ? (
            <Text className='type-caption-md text-foreground text-center'>
              {message}
            </Text>
          ) : null}
        </Animated.ScrollView>
        <ScrollTitleBar
          leading={
            <BackButton
              label='Dev'
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.replace('/dev');
              }}
            />
          }
          title='Local database'
          scrollY={scrollY}
        />
      </View>
    </Screen>
  );
}

export default function LocalDatabaseRoute() {
  return __DEV__ ? <LocalDatabase /> : <Redirect href='/' />;
}
