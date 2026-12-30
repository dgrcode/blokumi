import { useState, type ReactNode } from 'react';
import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Info } from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { generateId } from '@/lib/id';
import {
  BackButton,
  BarTextButton,
  ButtonSecondary,
  CardTitle,
  Screen,
  ScreenMessage,
  ScrollTitleBar,
  useScrollTitle,
} from '@/components/core';
import { Icon } from '@/components/ui/icon';
import { db } from '@/db';
import { confirmProductLabel } from '@/db/queries/products';
import type { ProductEvent } from '@/db/schema';
import { dismissToPage } from '@/features/tab-pager/page-store';
import { MacrosCard } from './macros-card';
import { ProductScanButton, ProductScanFlow } from './product-scan';
import { ProductUsageGrid } from './product-usage-grid';
import {
  formatEventDate,
  needsVerification,
  nutritionOf,
  productEventLabel,
} from './product-view';
import { applyConfirmedScan, type ConfirmedScan } from './repository';
import { useOpenProduct, useProductDetail } from './use-product-detail';

function HistoryEvent({
  event,
  previous,
}: {
  event: ProductEvent;
  previous?: ProductEvent;
}) {
  return (
    <View className='gap-1 py-2'>
      <View className='flex-row items-center gap-3'>
        <Text className='type-body-md text-foreground min-w-0 flex-1'>
          {productEventLabel(event, previous)}
        </Text>
        <Text className='type-caption-md text-muted-foreground tabular-nums'>
          {formatEventDate(event.occurredAt)}
        </Text>
      </View>
      {event.sourceText ? (
        <Text className='type-caption-md text-muted-foreground'>
          “{event.sourceText}”
        </Text>
      ) : null}
    </View>
  );
}

/** A card of the product page with its title inside. `aside` shows at the end of the title row. */
function Section({
  title,
  aside,
  children,
}: {
  title: string;
  aside?: string;
  children: ReactNode;
}) {
  return (
    <View className='bg-soft-cloud gap-4 rounded-3xl p-4'>
      <View className='flex-row items-baseline justify-between gap-3'>
        <CardTitle>{title}</CardTitle>
        {aside ? (
          <Text className='type-caption-md text-muted-foreground'>{aside}</Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

/** A card that says how many past entries use old values of the product, with a button that opens them. */
function OutdatedEntriesNotice({
  count,
  onReview,
}: {
  count: number;
  onReview: () => void;
}) {
  return (
    <View className='bg-soft-cloud flex-row items-center gap-3 rounded-3xl py-3 pr-3 pl-4'>
      <Icon as={Info} className='text-muted-foreground size-5' />
      <View className='min-w-0 flex-1'>
        <Text className='type-body-md text-foreground'>
          {count === 1
            ? '1 entry has old values'
            : `${count} entries have old values`}
        </Text>
      </View>
      <Pressable
        testID='product-outdated-entry-products-button'
        accessibilityRole='button'
        accessibilityLabel='Review past entries'
        onPress={onReview}
        className='bg-secondary h-9 items-center justify-center rounded-full px-4 active:opacity-70'
      >
        <Text className='type-body-md text-foreground'>Review</Text>
      </Pressable>
    </View>
  );
}

export function ProductScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, userId, query } = useProductDetail(id);
  const openProduct = useOpenProduct();
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const {
    scrollY,
    barHeight,
    headTop,
    titleRect,
    titleUnderBar,
    titleStyle,
    onScroll,
  } = useScrollTitle();

  const verify = useMutation({
    mutationFn: async () => {
      if (!userId || !id) throw new Error('A product and a user are required');
      confirmProductLabel(db, { userId, id, eventId: generateId() });
    },
  });

  const applyScan = useMutation({
    mutationFn: async (scan: ConfirmedScan) => {
      if (!userId || !query.data) {
        throw new Error('A product and a user are required');
      }
      applyConfirmedScan(userId, query.data.product, scan);
    },
  });

  const close = () => {
    if (router.canGoBack()) router.back();
    else dismissToPage('products');
  };

  const back = <BackButton label='Back to products' onPress={close} />;

  if (session.isPending || query.isPending) {
    return (
      <Screen testID='product-screen'>
        <StatusBar style='light' />
        <View className='px-4 pt-5'>{back}</View>
        <ScreenMessage
          testID='product-loading'
          title='Opening the product…'
          description='The product is coming from this device.'
        />
      </Screen>
    );
  }

  if (query.error || !query.data) {
    return (
      <Screen testID='product-screen'>
        <StatusBar style='light' />
        <View className='px-4 pt-5'>{back}</View>
        <ScreenMessage
          testID='product-error'
          title={
            query.error
              ? 'The product could not be read.'
              : 'This product is gone.'
          }
          description={
            query.error
              ? 'The local database is still intact. Try reading it again.'
              : 'It was archived or does not exist.'
          }
          actionLabel={query.error ? 'Try again' : undefined}
          onAction={query.error ? () => query.refetch() : undefined}
        />
      </Screen>
    );
  }

  const { product, uses, outdatedCount, events, dailyGrams, today } =
    query.data;
  const descriptor = product.brand;
  const grams = {
    protein: product.proteinGramsPer100g,
    carbohydrate: product.carbohydrateGramsPer100g,
    fat: product.fatGramsPer100g,
  };

  return (
    <Screen testID='product-screen'>
      <StatusBar style='light' />
      <View className='flex-1'>
        <Animated.ScrollView
          className='flex-1'
          contentContainerClassName='gap-3 px-4 pt-24 pb-10'
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          <View
            className='gap-1 pb-2'
            onLayout={event => headTop.set(event.nativeEvent.layout.y)}
          >
            <Animated.Text
              accessibilityRole='header'
              className='type-heading-lg text-foreground'
              style={titleStyle}
              onLayout={event => {
                const { y, height } = event.nativeEvent.layout;
                titleRect.set({ y, height });
              }}
            >
              {product.name}
            </Animated.Text>
            {descriptor ? (
              <Text className='type-caption-md text-muted-foreground'>
                {descriptor}
              </Text>
            ) : null}
          </View>

          {outdatedCount > 0 ? (
            <OutdatedEntriesNotice
              count={outdatedCount}
              onReview={() =>
                router.push({
                  pathname: '/product/[id]/outdated',
                  params: { id: product.id },
                })
              }
            />
          ) : null}

          <MacrosCard
            kcal={product.caloriesKcalPer100g}
            grams={grams}
            basis='per 100 g'
          >
            {needsVerification(product) && userId ? (
              <View className='flex-row items-center gap-3'>
                <ButtonSecondary
                  label='Mark as verified'
                  className='bg-secondary flex-1'
                  disabled={verify.isPending || applyScan.isPending}
                  testID='product-verify-button'
                  onPress={async () => {
                    setError(null);
                    try {
                      await verify.mutateAsync();
                    } catch {
                      setError('The product was not marked as verified.');
                      return;
                    }
                  }}
                />
                <ProductScanButton
                  testID='product-scan-button'
                  className='bg-secondary'
                  disabled={verify.isPending || applyScan.isPending}
                  onPress={() => setScanning(true)}
                />
                <ProductScanFlow
                  visible={scanning}
                  userId={userId}
                  target={{
                    id: product.id,
                    name: product.name,
                    brand: product.brand,
                    nutrition: nutritionOf(product),
                  }}
                  onClose={() => setScanning(false)}
                  onUseSaved={keptId =>
                    router.replace({
                      pathname: '/product/[id]',
                      params: { id: keptId },
                    })
                  }
                  onConfirm={async scan => {
                    setError(null);
                    try {
                      await applyScan.mutateAsync(scan);
                    } catch {
                      setError('The scanned values were not saved.');
                      return;
                    }
                  }}
                />
              </View>
            ) : null}
          </MacrosCard>

          <Section
            title='Uses'
            aside={`${uses} ${uses === 1 ? 'use' : 'uses'}`}
          >
            <ProductUsageGrid dailyGrams={dailyGrams} today={today} />
          </Section>

          {product.ingredients ? (
            <Section title='Ingredients'>
              <Text className='type-body-md text-foreground'>
                {product.ingredients}
              </Text>
            </Section>
          ) : null}

          <Section title='History'>
            <View>
              {events.map((event, index) => (
                <HistoryEvent
                  key={event.id}
                  event={event}
                  previous={events[index - 1]}
                />
              ))}
            </View>
          </Section>

          {error ? (
            <Text
              accessibilityRole='alert'
              className='type-caption-md text-foreground'
            >
              {error}
            </Text>
          ) : null}
        </Animated.ScrollView>
        <ScrollTitleBar
          leading={back}
          trailing={
            <BarTextButton
              testID='product-edit-button'
              label='Edit'
              onPress={() => openProduct(product.id, 'edit')}
            />
          }
          title={product.name}
          scrollY={scrollY}
          titleUnderBar={titleUnderBar}
          onHeight={height => barHeight.set(height)}
        />
      </View>
    </Screen>
  );
}
