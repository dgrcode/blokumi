import { useCallback, useEffect, useRef, useState } from 'react';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Alert, Keyboard, Text, View, type FlatList } from 'react-native';
import Animated, {
  Easing,
  Keyframe,
  LayoutAnimationConfig,
  ReduceMotion,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSession } from '@/lib/auth';
import { generateId } from '@/lib/id';
import { useResetOnBlur } from '@/lib/use-reset-on-blur';
import { cn } from '@/lib/utils';
import {
  BarTextButton,
  CloseButton,
  Screen,
  ScreenMessage,
  ScrollEdgeBackground,
} from '@/components/core';
import { db } from '@/db';
import { addProductToEntry } from '@/db/queries/entries';
import {
  listMatchingProducts,
  usualEntryProductGrams,
} from '@/db/queries/products';
import type { Product } from '@/db/schema';
import { addReselectListener } from '@/features/tab-pager/page-store';
import { ProductRow, ProductSearchField } from './product-list';
import { needsVerification, per100gValues } from './product-view';
import { useOpenProduct } from './use-product-detail';

const easeOut = Easing.bezier(0.23, 1, 0.32, 1);

/** How the Unverified button and the close button appear when they swap. */
const swapEntering = new Keyframe({
  0: { opacity: 0, transform: [{ scale: 0.9 }] },
  100: { opacity: 1, transform: [{ scale: 1 }], easing: easeOut },
})
  .duration(180)
  .reduceMotion(ReduceMotion.System);

/** How the Unverified button and the close button leave when they swap. */
const swapExiting = new Keyframe({
  0: { opacity: 1, transform: [{ scale: 1 }] },
  100: { opacity: 0, transform: [{ scale: 0.9 }], easing: easeOut },
})
  .duration(120)
  .reduceMotion(ReduceMotion.System);

/** "Hacendado · 97 kcal · 9 g protein / 100 g" */
function productDetail(product: Product) {
  const descriptor = product.brand;
  const values = per100gValues(product);
  return `${descriptor ? `${descriptor} · ` : ''}${values.kcal} kcal · ${values.protein} g protein / 100 g`;
}

/**
 * The product library. With `pickForEntry`, a tap adds the product to that
 * entry and goes back, instead of opening the product.
 */
export function ProductLibraryScreen({
  pickForEntry,
  active = true,
  onSearchFocusChange,
}: {
  pickForEntry?: string;
  active?: boolean;
  onSearchFocusChange?: (focused: boolean) => void;
} = {}) {
  const session = useSession();
  const userId = session.data?.user.id;
  const [search, setSearch] = useState('');
  const [onlyToVerify, setOnlyToVerify] = useState(false);
  const searchFocused = useRef(false);
  const resetSearch = useCallback(() => {
    setSearch('');
    setOnlyToVerify(false);
  }, []);
  const keepSearch = useResetOnBlur(resetSearch);

  const list = useRef<FlatList<Product>>(null);
  useEffect(
    () =>
      addReselectListener(page => {
        if (page === 'products')
          list.current?.scrollToOffset({ offset: 0, animated: true });
      }),
    []
  );
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler(event => {
    scrollY.set(event.contentOffset.y);
  });
  const rowsOpacity = useSharedValue(1);
  const rowsStyle = useAnimatedStyle(() => ({ opacity: rowsOpacity.get() }));
  const showRows = (next: boolean) => {
    setOnlyToVerify(next);
    rowsOpacity.set(withTiming(1, { duration: 180, easing: easeOut }));
  };
  const changeFilter = (next: boolean) => {
    rowsOpacity.set(
      withTiming(0, { duration: 100, easing: easeOut }, finished => {
        if (finished) scheduleOnRN(showRows, next);
      })
    );
  };

  const [wasActive, setWasActive] = useState(active);
  if (wasActive !== active) {
    setWasActive(active);
    if (!active) resetSearch();
  }
  useEffect(() => {
    if (!active && searchFocused.current) Keyboard.dismiss();
  }, [active]);

  const libraryQuery = (text: string) => ({
    queryKey: ['products', 'library', userId, text],
    enabled: Boolean(userId),
    queryFn: () => {
      if (!userId) throw new Error('An authenticated user is required');
      return listMatchingProducts(db, { userId, query: text });
    },
  });
  const query = useQuery({
    ...libraryQuery(search),
    placeholderData: keepPreviousData,
  });
  const saved = useQuery(libraryQuery(''));

  const pick = useMutation({
    mutationFn: async (productId: string) => {
      if (!userId || !pickForEntry) throw new Error('No entry to add to');
      addProductToEntry(db, {
        userId,
        entryId: pickForEntry,
        id: generateId(),
        productId,
        amountGrams: usualEntryProductGrams(db, { userId, productId }),
      });
    },
  });

  const openProductScreen = useOpenProduct();
  const picked = useRef(false);

  const openProduct = async (product: Product) => {
    if (!pickForEntry) {
      keepSearch();
      await openProductScreen(product.id);
      return;
    }
    if (picked.current) return;
    picked.current = true;
    router.back();
    try {
      await pick.mutateAsync(product.id);
    } catch {
      Alert.alert('Product not added', 'Add it to the entry again.');
    }
  };

  const toVerify = (saved.data ?? []).filter(needsVerification).length;
  const filtering = onlyToVerify && toVerify > 0;
  const shown = filtering
    ? (query.data ?? []).filter(needsVerification)
    : (query.data ?? []);

  return (
    <Screen
      testID={pickForEntry ? 'product-pick-screen' : 'products-screen'}
      withTopInset={!pickForEntry}
      className={pickForEntry ? 'bg-raised' : undefined}
    >
      <StatusBar style='light' />
      {pickForEntry ? (
        <View className='px-4 pt-5 pb-3'>
          <Text
            accessibilityRole='header'
            className='type-body-strong text-foreground text-center'
          >
            Add a product
          </Text>
        </View>
      ) : null}
      <View className='flex-1' collapsable={false}>
        <Animated.FlatList
          ref={list}
          data={shown}
          keyExtractor={product => product.id}
          className='flex-1'
          contentContainerClassName={cn(
            'px-4',
            pickForEntry ? 'pb-safe-offset-6' : 'pt-20 pb-safe-offset-22'
          )}
          keyboardShouldPersistTaps='handled'
          onScroll={onScroll}
          scrollEventThrottle={16}
          ListHeaderComponent={
            <View className='pb-2'>
              <ProductSearchField
                testID='products-search'
                value={search}
                placeholder='Search your products'
                onChangeText={setSearch}
                onFocusChange={focused => {
                  searchFocused.current = focused;
                  onSearchFocusChange?.(focused);
                }}
              />
            </View>
          }
          renderItem={({ item }) => (
            <Animated.View style={rowsStyle}>
              <ProductRow
                testID={`product-row-${item.id}`}
                name={item.name}
                toVerify={needsVerification(item)}
                detail={productDetail(item)}
                accessibilityLabel={`Open ${item.name}${needsVerification(item) ? ', to verify' : ''}`}
                onPress={() => void openProduct(item)}
              />
            </Animated.View>
          )}
          ListEmptyComponent={
            query.isPending || session.isPending ? (
              <ScreenMessage
                testID='products-loading'
                title='Reading products…'
                description='Saved products are coming from this device.'
              />
            ) : query.error ? (
              <ScreenMessage
                testID='products-error'
                title='Products could not be read.'
                description='The local database is still intact. Try reading it again.'
                actionLabel='Try again'
                onAction={() => query.refetch()}
              />
            ) : search ? (
              <Text
                testID='products-no-results'
                className='type-body-md text-muted-foreground pt-8 text-center'
              >
                No results for “{search}”
              </Text>
            ) : (
              <ScreenMessage
                testID='products-empty'
                title='No products yet.'
                description='Save a product to log it by weight.'
              />
            )
          }
        />
        {pickForEntry ? null : (
          <View className='absolute inset-x-0 top-0 px-4 pt-5 pb-4'>
            <ScrollEdgeBackground scrollY={scrollY} />
            <View className='h-11 flex-row items-center justify-between gap-2'>
              <Text className='type-heading-xl text-foreground'>Products</Text>
              <LayoutAnimationConfig skipEntering>
                {filtering ? (
                  <Animated.View
                    key='close'
                    entering={swapEntering}
                    exiting={swapExiting}
                    className='absolute right-0'
                  >
                    <CloseButton
                      testID='products-to-verify-close'
                      label='Show all products'
                      onPress={() => changeFilter(false)}
                    />
                  </Animated.View>
                ) : toVerify > 0 ? (
                  <Animated.View
                    key='verify'
                    entering={swapEntering}
                    exiting={swapExiting}
                    className='absolute right-0'
                  >
                    <BarTextButton
                      testID='products-to-verify'
                      label='Unverified'
                      onPress={() => changeFilter(true)}
                    />
                  </Animated.View>
                ) : null}
              </LayoutAnimationConfig>
            </View>
          </View>
        )}
      </View>
    </Screen>
  );
}
