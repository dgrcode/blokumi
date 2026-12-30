import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Check, ChevronDown } from 'lucide-react-native';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import Animated, {
  LayoutAnimationConfig,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { slotValues } from '@workspace/shared/schemas/nutrition';
import type { Slot } from '@workspace/shared/types/nutrition';
import { formatAmount } from '@/lib/format';
import { formatClock } from '@/lib/local-date';
import { createStoredFlag } from '@/lib/stored-flag';
import { tryOr } from '@/lib/utils';
import {
  BackButton,
  cardLayoutTransition,
  CardTitle,
  coveredFraction,
  GlassSurface,
  KeyboardAwareScroll,
  Screen,
  ScreenMessage,
  ScrollTitleBar,
  useScrollTitle,
  useToast,
  type HeadRect,
} from '@/components/core';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Icon } from '@/components/ui/icon';
import { db } from '@/db';
import {
  deleteEntry,
  moveEntryToSlot,
  removeEntryProduct,
  renameEntry,
  restoreEntryProduct,
  updateEntryProductAmounts,
} from '@/db/queries/entries';
import type { EntryProduct } from '@/db/schema';
import { slotLabels } from '@/features/day/slots';
import {
  EntryProductSheet,
  useReplaceEntryProduct,
} from './entry-product-sheet';
import {
  AddProductButton,
  EntryProducts,
  entryRow,
  EntrySummaryCard,
  openProductDetail,
  useEntryDetail,
  type EntryRow,
} from './entry-table';

/**
 * The grams that the user types for each entry product, by entry product id.
 * `save` writes the draft of each entry product in `entryProductIds` to the
 * database. The hook also saves when the component unmounts. When a write
 * fails, it shows a danger toast.
 */
function useGramsDraft(target: {
  userId: string | undefined;
  entryId: string | undefined;
  entryProductIds: string[];
}) {
  const showToast = useToast();
  const [draft, setDraft] = useState<Record<string, number>>({});
  const latest = useRef({ draft, ...target });
  useEffect(() => {
    latest.current = { draft, ...target };
  });
  const save = useCallback(() => {
    const { draft, userId, entryId, entryProductIds } = latest.current;
    const amounts = entryProductIds.flatMap(id =>
      draft[id] === undefined ? [] : [{ id, amountGrams: draft[id] }]
    );
    if (!userId || !entryId || amounts.length === 0) return;
    try {
      updateEntryProductAmounts(db, { userId, entryId, amounts });
    } catch {
      showToast({ message: 'The weight was not saved.', tone: 'danger' });
    }
  }, [showToast]);
  useEffect(() => save, [save]);
  const setGrams = (entryProductId: string, grams: number | undefined) =>
    setDraft(current => {
      const { [entryProductId]: _, ...rest } = current;
      return grams === undefined ? rest : { ...rest, [entryProductId]: grams };
    });
  return { draft, setGrams, save };
}

function SlotMenu({
  slot,
  disabled,
  onSelect,
}: {
  slot: Slot;
  disabled: boolean;
  onSelect: (slot: Slot) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        accessibilityLabel={`Filed under ${slotLabels[slot]}`}
        disabled={disabled}
        testID='entry-slot-pill'
        hitSlop={8}
        className='bg-soft-cloud h-14 flex-row items-center justify-between rounded-3xl px-4 active:opacity-60'
      >
        <CardTitle>Meal</CardTitle>
        <View className='flex-row items-center gap-2'>
          <Text className='type-body-md text-foreground'>
            {slotLabels[slot]}
          </Text>
          <Icon as={ChevronDown} className='text-foreground size-5' />
        </View>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align='end'
        sideOffset={6}
        className='min-w-[200px] rounded-3xl border-0 bg-transparent p-1.5 shadow-none'
      >
        <GlassSurface floating className='rounded-3xl' />
        {slotValues.map(value => (
          <DropdownMenuItem
            key={value}
            onPress={() => onSelect(value)}
            className='h-11 justify-between rounded-2xl px-3 py-0'
          >
            <Text className='type-body-md text-foreground'>
              {slotLabels[value]}
            </Text>
            {value === slot ? (
              <Icon
                as={Check}
                className='text-foreground size-4'
                strokeWidth={2.5}
              />
            ) : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

const useShowBars = createStoredFlag('entry.show-bars', true);

export function EntryDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const query = useEntryDetail(id);
  const [title, setTitle] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const showToast = useToast();
  const [showBars, setShowBars] = useShowBars();
  const grams = useGramsDraft({
    userId: query.userId,
    entryId: id,
    entryProductIds:
      query.data?.entryProducts.map(entryProduct => entryProduct.id) ?? [],
  });
  const {
    scrollY,
    barHeight,
    headTop,
    titleRect,
    titleUnderBar,
    titleStyle,
    onScroll,
  } = useScrollTitle();
  const slotRect = useSharedValue<HeadRect | null>(null);
  const slotStyle = useAnimatedStyle(() => {
    const rect = slotRect.get();
    return {
      opacity: rect
        ? 1 -
          coveredFraction(rect, headTop.get(), scrollY.get(), barHeight.get())
        : 1,
    };
  });
  const replace = useReplaceEntryProduct({
    entryId: id,
    userId: query.userId,
    onError: setError,
  });

  const close = () => {
    if (router.canGoBack()) router.back();
    else
      router.replace({
        pathname: '/',
        params: { date: query.data?.entry.localDate },
      });
  };

  const move = useMutation({
    mutationFn: async (slot: Slot) => {
      if (!query.userId || !id)
        throw new Error('An entry and a user are required');
      moveEntryToSlot(db, { userId: query.userId, entryId: id, slot });
    },
  });

  const rename = useMutation({
    mutationFn: async (newTitle: string) => {
      if (!query.userId || !id)
        throw new Error('An entry and a user are required');
      renameEntry(db, { userId: query.userId, id, title: newTitle });
    },
  });

  const removeProduct = useMutation({
    mutationFn: async (entryProductId: string) => {
      if (!query.userId || !id)
        throw new Error('An entry and a user are required');
      return removeEntryProduct(db, {
        userId: query.userId,
        entryId: id,
        entryProductId,
      });
    },
  });

  const remove = useMutation({
    mutationFn: async () => {
      if (!query.userId || !id)
        throw new Error('An entry and a user are required');
      deleteEntry(db, { userId: query.userId, id });
    },
  });

  const header = <BackButton label='Back to home' onPress={close} />;

  if (query.sessionPending || query.isPending) {
    return (
      <Screen testID='entry-detail-screen'>
        <StatusBar style='light' />
        <View className='px-4 pt-5'>{header}</View>
        <ScreenMessage
          testID='entry-loading'
          title='Opening the entry…'
          description='The entry and its products are read from this device.'
        />
      </Screen>
    );
  }

  if (query.error || !query.data) {
    return (
      <Screen testID='entry-detail-screen'>
        <StatusBar style='light' />
        <View className='px-4 pt-5'>{header}</View>
        <ScreenMessage
          testID='entry-error'
          title={
            query.error ? 'The entry could not be read.' : 'This entry is gone.'
          }
          description={
            query.error
              ? 'The local database is still intact. Try reading it again.'
              : 'It was deleted or moved to another account.'
          }
          actionLabel={query.error ? 'Try again' : undefined}
          onAction={query.error ? () => query.refetch() : undefined}
        />
      </Screen>
    );
  }

  const { entry, entryProducts } = query.data;
  const rows = entryProducts.map(entryProduct =>
    entryRow(
      entryProduct,
      grams.draft[entryProduct.id] ?? entryProduct.amountGrams
    )
  );
  const selectedRow = rows.find(row => row.product.id === selectedId);
  const totalGrams = rows.reduce((sum, row) => sum + row.grams, 0);
  const clockText = formatClock(entry.consumedAt);
  const totalGramsText = formatAmount(Math.round(totalGrams));

  const handleMove = async (slot: Slot) => {
    if (entry.slot === slot) return;
    setError(null);
    try {
      await move.mutateAsync(slot);
    } catch {
      setError('The entry was not moved.');
    }
  };

  const titleText = title ?? entry.title;

  const saveTitle = async () => {
    const newTitle = titleText.trim();
    if (!newTitle || newTitle === entry.title) {
      setTitle(undefined);
      return;
    }
    setError(null);
    try {
      await rename.mutateAsync(newTitle);
    } catch {
      setError('The name was not saved.');
      setTitle(undefined);
      return;
    }
    setTitle(newTitle);
  };

  const handleRemoveProduct = async (row: EntryRow) => {
    setError(null);
    let entryProduct: EntryProduct | null;
    try {
      entryProduct = await removeProduct.mutateAsync(row.product.id);
    } catch {
      setError('The product was not removed.');
      return;
    }
    if (entryProduct)
      showToast({
        message: `Removed ${entryProduct.productName}`,
        action: {
          label: 'Undo',
          onPress: () => undoRemoveProduct(entryProduct),
        },
      });
  };

  const undoRemoveProduct = (entryProduct: EntryProduct) => {
    setError(null);
    if (!query.userId) return;
    const { userId } = query;
    const restored = tryOr(
      () => restoreEntryProduct(db, { userId, entryProduct }),
      false
    );
    if (!restored) setError('The product was not put back.');
  };

  const handleDelete = () =>
    Alert.alert('Delete this entry?', `${entry.title} leaves the log.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setError(null);
          try {
            await remove.mutateAsync();
          } catch {
            setError('The entry was not deleted.');
            return;
          }
          router.navigate({
            pathname: '/',
            params: { date: entry.localDate },
          });
          showToast({ message: `Deleted ${entry.title}`, aboveTabBar: true });
        },
      },
    ]);

  return (
    <Screen testID='entry-detail-screen'>
      <StatusBar style='light' />
      <View className='flex-1'>
        <KeyboardAwareScroll
          className='flex-1'
          contentContainerClassName='gap-8 px-4 pt-20 pb-10'
          keyboardShouldPersistTaps='handled'
          bottomOffset={40}
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          <View
            className='-mb-3 gap-1'
            onLayout={event => headTop.set(event.nativeEvent.layout.y)}
          >
            <Animated.View
              style={titleStyle}
              onLayout={event => {
                const { y, height } = event.nativeEvent.layout;
                titleRect.set({ y, height });
              }}
            >
              <TextInput
                accessibilityLabel='Entry title'
                testID='entry-title-input'
                value={titleText}
                onChangeText={setTitle}
                onEndEditing={saveTitle}
                multiline
                scrollEnabled={false}
                submitBehavior='blurAndSubmit'
                returnKeyType='done'
                className='type-heading-lg text-foreground p-0'
                cursorColorClassName='accent-foreground'
              />
            </Animated.View>
            <Animated.View
              className='flex-row items-center gap-2'
              style={slotStyle}
              onLayout={event => {
                const { y, height } = event.nativeEvent.layout;
                slotRect.set({ y, height });
              }}
            >
              <Text
                accessibilityLabel={`${clockText}, ${totalGramsText} grams`}
                className='type-body-md text-muted-foreground tabular-nums'
              >
                {clockText} · {totalGramsText} g
              </Text>
            </Animated.View>
            {entry.method === 'parse' &&
            !entry.sourceText &&
            entry.sourceImageUris.length === 0 ? (
              <Text className='type-caption-md text-muted-foreground'>
                The photo could not be saved on this phone.
              </Text>
            ) : null}
          </View>

          <LayoutAnimationConfig skipEntering>
            <View className='gap-3'>
              <SlotMenu
                slot={entry.slot}
                disabled={move.isPending}
                onSelect={handleMove}
              />
              <EntrySummaryCard rows={rows} />
              {rows.length > 0 ? (
                <EntryProducts
                  rows={rows}
                  showBars={showBars}
                  onChangeShowBars={setShowBars}
                  onPressRow={row => setSelectedId(row.product.id)}
                  onChangeGrams={(row, value) =>
                    grams.setGrams(row.product.id, value)
                  }
                  onEndEditingGrams={grams.save}
                />
              ) : null}
              <Animated.View layout={cardLayoutTransition}>
                <AddProductButton
                  onPress={() =>
                    router.push({
                      pathname: '/product/pick',
                      params: { entryId: entry.id },
                    })
                  }
                />
              </Animated.View>
            </View>
          </LayoutAnimationConfig>

          <Animated.View layout={cardLayoutTransition} className='gap-8'>
            {error ? (
              <Text
                accessibilityRole='alert'
                className='type-caption-md text-foreground'
              >
                {error}
              </Text>
            ) : null}

            <Pressable
              accessibilityRole='button'
              testID='entry-delete-button'
              disabled={remove.isPending}
              onPress={handleDelete}
              className='bg-soft-cloud h-12 items-center justify-center rounded-full active:opacity-70 disabled:opacity-40'
            >
              <Text className='type-body-md text-destructive'>
                Delete entry
              </Text>
            </Pressable>
          </Animated.View>
        </KeyboardAwareScroll>
        <ScrollTitleBar
          leading={header}
          title={titleText}
          scrollY={scrollY}
          titleUnderBar={titleUnderBar}
          onHeight={height => barHeight.set(height)}
        />
      </View>
      {selectedRow && query.userId ? (
        <EntryProductSheet
          key={selectedRow.product.id}
          row={selectedRow}
          rows={rows}
          userId={query.userId}
          onClose={() => setSelectedId(null)}
          onOpen={() => openProductDetail(selectedRow.product.productId)}
          onReplace={productId => {
            setError(null);
            void replace(selectedRow.product.id, productId);
          }}
          onRemove={() => void handleRemoveProduct(selectedRow)}
        />
      ) : null}
    </Screen>
  );
}
