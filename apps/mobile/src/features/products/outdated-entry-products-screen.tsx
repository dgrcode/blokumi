import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Check } from 'lucide-react-native';
import {
  Platform,
  Pressable,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import Animated from 'react-native-reanimated';
import { useSession } from '@/lib/auth';
import { formatAmount } from '@/lib/format';
import { formatClock, formatDayLabel } from '@/lib/local-date';
import { cn } from '@/lib/utils';
import {
  BackButton,
  ButtonPrimary,
  CloseButton,
  Screen,
  ScreenMessage,
  ScrollTitleBar,
  useScrollTitle,
  useToast,
} from '@/components/core';
import { Icon } from '@/components/ui/icon';
import { db } from '@/db';
import {
  applyProductRevisionToEntryProducts,
  getProductRow,
  listOutdatedEntryProducts,
  type OutdatedEntryProduct,
} from '@/db/queries/products';

function kcal(value: number) {
  return formatAmount(Math.round(value));
}

function OutdatedEntryProductRow({
  use,
  selected,
  first,
  compact,
  onPress,
}: {
  use: OutdatedEntryProduct;
  selected: boolean;
  first: boolean;
  compact: boolean;
  onPress: () => void;
}) {
  const { entryProduct, entry, current } = use;
  const date = formatDayLabel(use.localDate);
  const time = formatClock(entry.consumedAt);
  const amount = `${formatAmount(entryProduct.amountGrams)} g`;
  const values = [
    {
      label: 'Calories',
      before: kcal(entryProduct.caloriesKcal),
      after: kcal(current.caloriesKcal),
      unit: 'kcal',
    },
    {
      label: 'Protein',
      before: formatAmount(entryProduct.proteinGrams),
      after: formatAmount(current.proteinGrams),
      unit: 'g',
    },
    {
      label: 'Carbs',
      before: formatAmount(entryProduct.carbohydrateGrams),
      after: formatAmount(current.carbohydrateGrams),
      unit: 'g',
    },
    {
      label: 'Fat',
      before: formatAmount(entryProduct.fatGrams),
      after: formatAmount(current.fatGrams),
      unit: 'g',
    },
  ];
  const hasChanges = values.some(value => value.before !== value.after);
  const comparisonRows = compact
    ? [values.slice(0, 2), values.slice(2)]
    : [values];
  const noVisibleChange = !hasChanges;
  const summary = [
    `${date}, ${time}`,
    amount,
    noVisibleChange ? 'No visible nutrition change' : null,
    ...(hasChanges
      ? values.map(({ label, before, after, unit }) =>
          before === after
            ? `${label}, ${after} ${unit}, unchanged`
            : `${label}, from ${before} to ${after} ${unit}`
        )
      : []),
  ]
    .filter(Boolean)
    .join('. ');

  return (
    <Pressable
      testID={`outdated-entry-product-${entryProduct.id}`}
      accessibilityRole='checkbox'
      accessibilityLabel={summary}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      className={cn(
        'flex-row items-start gap-3 py-3 active:opacity-60',
        !first && 'border-border border-t'
      )}
    >
      <View
        className={cn(
          'size-6 shrink-0 items-center justify-center rounded-full',
          selected ? 'bg-primary' : 'border-muted-foreground border-[1.5px]'
        )}
      >
        {selected ? (
          <Icon
            as={Check}
            className='text-primary-foreground size-4'
            strokeWidth={3}
          />
        ) : null}
      </View>
      <View className='min-w-0 flex-1 gap-2.5'>
        <View className='flex-row items-center gap-2'>
          <Text className='type-caption-md text-foreground min-w-0 flex-1'>
            {date}
            <Text className='type-caption-md text-muted-foreground'>{`, ${time}`}</Text>
          </Text>
          <Text className='type-caption-md text-muted-foreground shrink-0 tabular-nums'>
            {amount}
          </Text>
        </View>
        {hasChanges ? (
          <View className='gap-2'>
            {comparisonRows.map(row => (
              <View key={row[0].label} className='flex-row gap-2'>
                {row.map(({ label, before, after, unit }) => (
                  <View
                    key={label}
                    className={cn(
                      'min-w-0 gap-0.5',
                      compact ? 'flex-1' : unit === 'kcal' ? 'flex-5' : 'flex-4'
                    )}
                  >
                    <Text className='type-caption-md font-body! text-muted-foreground'>
                      {label}
                    </Text>
                    <Text className='type-caption-md font-body! text-muted-foreground tabular-nums'>
                      {`${before}\u00a0${unit}`}
                    </Text>
                    <Text className='type-caption-md font-body-semibold! text-foreground tabular-nums'>
                      {`${after}\u00a0${unit}`}
                    </Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        ) : null}
        {noVisibleChange ? (
          <Text className='type-caption-md text-muted-foreground'>
            No visible nutrition change
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

/** The top bar pill that selects every entry, or clears the selection when every entry is selected. */
function SelectAllButton({
  allSelected,
  onPress,
}: {
  allSelected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      testID='outdated-entry-products-select-all'
      accessibilityRole='button'
      onPress={onPress}
      className='bg-soft-cloud h-11 items-center justify-center rounded-full px-5 active:opacity-70'
    >
      <Text className='type-body-md text-foreground'>
        {allSelected ? 'Deselect all' : 'Select all'}
      </Text>
    </Pressable>
  );
}

/** The toast after a save, for example "2 past entries updated". It names only the entries that changed. */
function savedMessage(updated: number) {
  if (updated === 0) return 'Past entries unchanged';
  return updated === 1
    ? '1 past entry updated'
    : `${updated} past entries updated`;
}

/** Shows past entries as a page sheet on iOS. Android shows a full page. */
const sheet = Platform.OS === 'ios';

/** Lets the user move past entry products of a product to its current values. */
export function OutdatedEntryProductsScreen() {
  const { width, fontScale } = useWindowDimensions();
  const compactComparison = width < 360 || fontScale > 1.1;
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useSession();
  const userId = session.data?.user.id;
  const showToast = useToast();
  const [excluded, setExcluded] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const {
    scrollY,
    barHeight,
    headTop,
    titleRect,
    titleUnderBar,
    titleStyle,
    onScroll,
  } = useScrollTitle();

  const query = useQuery({
    queryKey: ['products', 'outdated-entry-products', userId, id],
    enabled: Boolean(userId && id),
    queryFn: () => {
      if (!userId || !id) throw new Error('A product and a user are required');
      const product = getProductRow(db, { userId, id });
      return product
        ? {
            product,
            uses: listOutdatedEntryProducts(db, { userId, productId: id }),
          }
        : null;
    },
  });

  const apply = useMutation({
    mutationFn: async (input: {
      entryProductIds: string[];
      keptEntryProductIds: string[];
    }) => {
      if (!userId || !id) throw new Error('A product and a user are required');
      applyProductRevisionToEntryProducts(db, {
        userId,
        productId: id,
        ...input,
      });
    },
  });

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/product/[id]', params: { id } });
  };

  const uses = query.data?.uses ?? [];
  const listedIds = uses.map(use => use.entryProduct.id);
  const selectedIds = listedIds.filter(
    entryProductId => !excluded.has(entryProductId)
  );
  const keptIds = listedIds.filter(entryProductId =>
    excluded.has(entryProductId)
  );
  const toggle = (entryProductId: string) =>
    setExcluded(current => {
      const next = new Set(current);
      if (next.has(entryProductId)) next.delete(entryProductId);
      else next.add(entryProductId);
      return next;
    });

  const save = async () => {
    setError(null);
    try {
      await apply.mutateAsync({
        entryProductIds: selectedIds,
        keptEntryProductIds: keptIds,
      });
    } catch {
      setError('The past entries were not updated.');
      return;
    }
    close();
    showToast({
      message: savedMessage(selectedIds.length),
    });
  };

  const body = () => {
    if (!session.isPending && !userId) {
      return (
        <ScreenMessage
          testID='outdated-entry-products-signed-out'
          title='Sign in first'
          description='Sign in before you update past entries.'
        />
      );
    }
    if (session.isPending || query.isPending) {
      return (
        <ScreenMessage
          testID='outdated-entry-products-loading'
          title='Reading past entries…'
          description='The entries are coming from this device.'
        />
      );
    }
    if (query.error || !query.data) {
      return (
        <ScreenMessage
          testID='outdated-entry-products-error'
          title={
            query.error
              ? 'Past entries could not be read.'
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
      );
    }
    const { product } = query.data;
    if (uses.length === 0) {
      return (
        <ScreenMessage
          testID='outdated-entry-products-empty'
          title='Past entries are up to date'
          description='Every past entry uses the current values.'
          actionLabel='Close'
          onAction={close}
        />
      );
    }
    return (
      <Animated.ScrollView
        className='flex-1'
        contentContainerClassName='gap-3 px-4 pt-24 pb-safe-offset-28'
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
          <Text className='type-caption-md text-muted-foreground'>
            Select entries to apply the new values. Amounts stay the same.
          </Text>
        </View>

        <View className='bg-soft-cloud rounded-3xl px-4 py-1'>
          {uses.map((use, index) => (
            <OutdatedEntryProductRow
              key={use.entryProduct.id}
              use={use}
              selected={!excluded.has(use.entryProduct.id)}
              first={index === 0}
              compact={compactComparison}
              onPress={() => toggle(use.entryProduct.id)}
            />
          ))}
        </View>

        {error ? (
          <Text
            accessibilityRole='alert'
            className='type-caption-md text-destructive px-1'
          >
            {error}
          </Text>
        ) : null}
      </Animated.ScrollView>
    );
  };

  return (
    <Screen testID='outdated-entry-products-screen' withTopInset={!sheet}>
      <StatusBar style='light' />
      <View className='flex-1'>
        {body()}
        <ScrollTitleBar
          leading={
            sheet ? (
              <CloseButton label='Close' onPress={close} />
            ) : (
              <BackButton label='Back to product' onPress={close} />
            )
          }
          trailing={
            uses.length > 1 ? (
              <SelectAllButton
                allSelected={excluded.size === 0}
                onPress={() =>
                  setExcluded(
                    excluded.size === 0
                      ? new Set(uses.map(use => use.entryProduct.id))
                      : new Set()
                  )
                }
              />
            ) : undefined
          }
          title={query.data?.product.name ?? 'Past entries'}
          scrollY={scrollY}
          titleUnderBar={titleUnderBar}
          onHeight={height => barHeight.set(height)}
        />
        {uses.length > 0 ? (
          <View
            pointerEvents='box-none'
            className='from-background via-background/90 to-background/0 pb-safe-offset-4 absolute inset-x-0 bottom-0 items-center bg-linear-to-t pt-10'
          >
            <ButtonPrimary
              testID='outdated-entry-products-apply'
              label={
                selectedIds.length === 0
                  ? 'Keep original values'
                  : selectedIds.length === 1
                    ? 'Update 1 entry'
                    : `Update ${selectedIds.length} entries`
              }
              disabled={apply.isPending}
              onPress={save}
            />
          </View>
        ) : null}
      </View>
    </Screen>
  );
}
