import { useRef, useState } from 'react';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { Bookmark, Camera, ImageIcon, X } from 'lucide-react-native';
import {
  Image,
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';
import Animated, { Easing, SlideInRight } from 'react-native-reanimated';
import { useCSSVariable } from 'uniwind';
import { maxParseImages } from '@workspace/shared/schemas/parse';
import {
  representativeMinuteOfDay,
  slotFromClock,
} from '@workspace/shared/utils/nutrition';
import { useSession } from '@/lib/auth';
import { parseDraftNumber } from '@/lib/draft-number';
import { formatAmount } from '@/lib/format';
import { generateId } from '@/lib/id';
import {
  formatDayLabel,
  isLocalDate,
  localDateAsDate,
  toLocalDateKey,
} from '@/lib/local-date';
import { posthog } from '@/lib/posthog';
import { cn, tryOr } from '@/lib/utils';
import { KeyboardSpacer, Screen } from '@/components/core';
import { Icon } from '@/components/ui/icon';
import { db } from '@/db';
import {
  defaultEntryProductGrams,
  listMatchingProducts,
  listProductUses,
  usualEntryProductGrams,
} from '@/db/queries/products';
import type { Product } from '@/db/schema';
import { isSlot } from '@/features/day/slots';
import { ProductRow } from '@/features/products/product-list';
import { needsVerification } from '@/features/products/product-view';
import { dismissToPage } from '@/features/tab-pager/page-store';
import {
  pickParsePhotos,
  takeParsePhoto,
  type ParsePhoto,
} from './parse-photo';
import { createPendingEntry, discardPendingEntry } from './pending-entries';
import { usePendingEntries } from './pending-entries-store';
import {
  buildProductUseStats,
  productUseWindowDays,
  rankProductsByUse,
} from './product-ranking';
import { logPickedProducts } from './repository';
import type { PickedProduct } from './types';
import { VerifiedBadge } from './verified-badge';

const suggestionLimit = 6;
const searchLimit = 20;

/** The current clock time on `localDate`. */
function consumedAtFor(localDate: string) {
  const now = new Date();
  const date = localDateAsDate(localDate);
  date.setHours(now.getHours(), now.getMinutes(), 0, 0);
  return date;
}

function kcalOf(product: Product, grams: number) {
  return Math.round((product.caloriesKcalPer100g * grams) / 100);
}

function CircleButton({
  label,
  icon,
  active = false,
  disabled,
  onPress,
}: {
  label: string;
  icon: typeof Camera;
  /** When true, the button shows the on state of a toggle. */
  active?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole='button'
      accessibilityLabel={label}
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        'size-11 items-center justify-center rounded-full active:scale-95 active:opacity-70 disabled:opacity-40',
        active ? 'bg-primary' : 'bg-soft-cloud'
      )}
    >
      <Icon
        as={icon}
        className={cn(
          'size-5',
          active ? 'text-primary-foreground' : 'text-foreground'
        )}
      />
    </Pressable>
  );
}

/**
 * A product of the new entry, with a field for its grams and a button that
 * removes it.
 */
function AddedProduct({
  product,
  first,
  draft,
  onChangeDraft,
  onRemove,
}: {
  product: Product;
  first: boolean;
  draft: string;
  onChangeDraft: (draft: string) => void;
  onRemove: () => void;
}) {
  const grams = parseDraftNumber(draft) ?? 0;
  const descriptor = product.brand;
  return (
    <View
      className={cn(
        'flex-row items-center gap-3 py-3',
        !first && 'border-border border-t'
      )}
    >
      <View className='min-w-0 flex-1 gap-0.5'>
        <View className='flex-row items-center gap-1.5'>
          <Text
            className='type-body-strong text-foreground shrink'
            numberOfLines={1}
          >
            {product.name}
          </Text>
          {needsVerification(product) ? null : <VerifiedBadge />}
        </View>
        <Text
          className='type-caption-md text-muted-foreground tabular-nums'
          numberOfLines={1}
        >
          {descriptor ? `${descriptor} · ` : ''}
          {formatAmount(kcalOf(product, grams))} kcal
        </Text>
      </View>
      {/* No line height: on iOS, a TextInput with a line height shows its
          digits lower than the unit. */}
      <View className='h-9 w-[84px] flex-row items-center'>
        <TextInput
          accessibilityLabel={`Grams of ${product.name}`}
          value={draft}
          onChangeText={onChangeDraft}
          keyboardType='decimal-pad'
          selectTextOnFocus
          className='type-input text-foreground h-full flex-1 p-0 text-right tabular-nums'
          cursorColorClassName='accent-foreground'
        />
        <Text className='type-input text-muted-foreground ml-1'>g</Text>
      </View>
      <Pressable
        accessibilityRole='button'
        accessibilityLabel={`Remove ${product.name}`}
        onPress={onRemove}
        hitSlop={8}
        className='bg-soft-cloud size-9 items-center justify-center rounded-full active:scale-95'
      >
        <Icon as={X} className='text-foreground size-4' strokeWidth={2.25} />
      </Pressable>
    </View>
  );
}

export function LogFoodScreen() {
  const params = useLocalSearchParams<{
    slot?: string;
    date?: string;
    /** The id of a failed pending entry to edit and send again. */
    retry?: string;
    /** `analytics` opens Home after the log. Without it, the screen closes. */
    from?: 'analytics';
  }>();
  const session = useSession();
  const userId = session.data?.user.id;
  const today = toLocalDateKey(new Date());
  const localDate = isLocalDate(params.date) ? params.date : today;
  const consumedAt = consumedAtFor(localDate);
  const slot = isSlot(params.slot)
    ? params.slot
    : slotFromClock({
        hour: consumedAt.getHours(),
        minute: consumedAt.getMinutes(),
      });

  const foreground = useCSSVariable('--color-foreground') as string;
  const [retried] = useState(() =>
    usePendingEntries
      .getState()
      .entries.find(entry => entry.id === params.retry)
  );
  const [text, setText] = useState(retried?.text ?? '');
  const [photos, setPhotos] = useState<ParsePhoto[]>(retried?.photos ?? []);
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState<PickedProduct[]>([]);
  // The text of each grams field, by product ID. It can be empty or not a number.
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const descriptionInput = useRef<TextInputInstance>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const searching = search.trim().length > 0;

  const allProducts = useQuery({
    queryKey: ['products', 'search', userId, ''],
    enabled: Boolean(userId),
    queryFn: () => {
      if (!userId) throw new Error('An authenticated user is required');
      return listMatchingProducts(db, { userId });
    },
  });

  const results = useQuery({
    queryKey: ['products', 'search', userId, search],
    placeholderData: keepPreviousData,
    enabled: Boolean(userId) && searching,
    queryFn: () => {
      if (!userId) throw new Error('An authenticated user is required');
      return listMatchingProducts(db, { userId, query: search });
    },
  });

  const useStats = useQuery({
    queryKey: ['products', 'use-stats', userId],
    enabled: Boolean(userId),
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: () => {
      if (!userId) throw new Error('An authenticated user is required');
      const since = new Date();
      since.setDate(since.getDate() - productUseWindowDays);
      return buildProductUseStats(listProductUses(db, { userId, since }));
    },
  });

  const stats = useStats.data ?? new Map();
  const referenceMinute = representativeMinuteOfDay(slot, {
    hour: consumedAt.getHours(),
    minute: consumedAt.getMinutes(),
  });
  const pickedIds = new Set(picked.map(item => item.product.id));

  const rank = (products: Product[]) =>
    rankProductsByUse(products, {
      stats,
      withProductIds: [...pickedIds],
      referenceMinute,
    });
  const options = rank((searching ? results.data : allProducts.data) ?? [])
    .filter(product => !pickedIds.has(product.id))
    .slice(0, searching ? searchLimit : suggestionLimit);

  const optionIds = options.map(product => product.id);
  const usualGrams = useQuery({
    queryKey: ['products', 'usual-grams', userId, optionIds.join(',')],
    placeholderData: keepPreviousData,
    enabled: Boolean(userId) && optionIds.length > 0,
    queryFn: () => {
      if (!userId) throw new Error('An authenticated user is required');
      return new Map(
        optionIds.map(productId => [
          productId,
          tryOr(
            () => usualEntryProductGrams(db, { userId, productId }),
            defaultEntryProductGrams
          ),
        ])
      );
    },
  });
  const usualGramsOf = (productId: string) =>
    usualGrams.data?.get(productId) ?? defaultEntryProductGrams;

  const draftOf = (item: PickedProduct) =>
    drafts[item.product.id] ?? String(item.grams);

  const addProduct = (product: Product, grams: number) => {
    setError(null);
    if (searching) setSearch('');
    setDrafts(current => ({ ...current, [product.id]: String(grams) }));
    setPicked(current =>
      current.some(item => item.product.id === product.id)
        ? current
        : [...current, { product, grams }]
    );
  };

  /**
   * Keeps the text of the field. The product gets the grams only when the text
   * is a number greater than 0.
   */
  const changeGrams = (productId: string, draft: string) => {
    setDrafts(current => ({ ...current, [productId]: draft }));
    const grams = parseDraftNumber(draft);
    if (grams === undefined || grams <= 0) return;
    setPicked(current =>
      current.map(item =>
        item.product.id === productId ? { ...item, grams } : item
      )
    );
  };

  const removeProduct = (productId: string) => {
    setError(null);
    setPicked(current => current.filter(item => item.product.id !== productId));
    setDrafts(current => {
      const { [productId]: _removed, ...rest } = current;
      return rest;
    });
  };

  const save = useMutation({
    mutationFn: async (products: PickedProduct[]) => {
      if (!userId) throw new Error('Sign in before you log food.');
      return logPickedProducts(
        db,
        { userId, localDate, consumedAt, slot, products },
        generateId
      );
    },
    onSuccess: () => posthog.capture('entry_logged', { method: 'pick' }),
  });

  const attach = useMutation({
    mutationFn: async (source: 'camera' | 'library') => {
      const room = maxParseImages - photos.length;
      if (source === 'library') return await pickParsePhotos(room);
      const taken = await takeParsePhoto();
      return taken ? [taken] : [];
    },
    onSuccess: added => {
      setPhotos(current => [...current, ...added].slice(0, maxParseImages));
    },
    onError: attachError => setError(attachError.message),
    onSettled: () => descriptionInput.current?.focus(),
  });

  const close = () => {
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  const hasDescription = text.trim().length > 0 || photos.length > 0;
  /** True from the tap on "Add" until the screen closes or the save fails. */
  const [busy, setBusy] = useState(false);
  const canAddPhoto = !attach.isPending && photos.length < maxParseImages;
  const gramsValid = picked.every(item => {
    const grams = parseDraftNumber(draftOf(item));
    return grams !== undefined && grams > 0;
  });
  const canAdd =
    !busy &&
    !attach.isPending &&
    gramsValid &&
    (hasDescription || picked.length > 0);
  const pickedKcal = picked.reduce(
    (total, item) => total + kcalOf(item.product, item.grams),
    0
  );

  const handleAdd = async () => {
    if (!canAdd) return;
    if (!userId) {
      setError('Sign in before you log food.');
      return;
    }
    Keyboard.dismiss();
    setError(null);
    setBusy(true);
    if (picked.length > 0) {
      try {
        await save.mutateAsync(picked);
      } catch (saveError) {
        setBusy(false);
        setError(
          saveError instanceof Error
            ? saveError.message
            : 'The food was not logged.'
        );
        return;
      }
    }
    if (hasDescription) {
      createPendingEntry({
        userId,
        localDate,
        consumedAt,
        slot,
        text: text.trim(),
        photos,
      });
      if (retried) discardPendingEntry(retried.id);
    }
    if (params.from === 'analytics') dismissToPage('home');
    else close();
  };

  const logKcal =
    !busy && pickedKcal > 0 && !hasDescription
      ? `${formatAmount(pickedKcal)} kcal`
      : null;

  return (
    <Screen testID='log-food-screen'>
      <View className='flex-1'>
        <View className='flex-row items-center justify-between px-5 pt-3 pb-2'>
          <CircleButton label='Cancel' icon={X} onPress={close} />
          {searchOpen ? null : (
            <Pressable
              accessibilityRole='button'
              onPress={() => {
                Keyboard.dismiss();
                setSearchOpen(true);
              }}
              className='bg-soft-cloud h-11 flex-row items-center gap-2 rounded-full px-5 active:scale-95 active:opacity-70 disabled:opacity-40'
            >
              <Icon
                as={Bookmark}
                className='text-foreground size-4'
                fill={foreground}
              />
              <Text className='type-body-strong text-foreground'>
                My products
              </Text>
            </Pressable>
          )}
        </View>

        {!searchOpen && localDate !== today ? (
          <Text
            testID='log-food-date'
            className='type-caption-md text-muted-foreground px-5 pt-1'
          >
            {formatDayLabel(localDate)}
          </Text>
        ) : null}

        <ScrollView
          className='flex-1'
          contentContainerClassName={cn(
            'gap-8 px-5 pt-5',
            searchOpen ? 'pb-24' : 'h-full pb-6'
          )}
          keyboardShouldPersistTaps='handled'
          keyboardDismissMode='on-drag'
        >
          {searchOpen ? (
            <Animated.View
              entering={SlideInRight.duration(280).easing(
                Easing.bezier(0.32, 0.72, 0, 1)
              )}
              className='gap-1'
            >
              <TextInput
                testID='log-food-search'
                accessibilityLabel='Search food'
                autoCorrect={false}
                returnKeyType='search'
                value={search}
                onChangeText={setSearch}
                placeholder='Search food…'
                className='type-heading-lg text-foreground p-0'
                placeholderTextColorClassName='accent-stone'
                cursorColorClassName='accent-foreground'
              />
              <View className='pt-3'>
                {picked.length > 0 ? (
                  <Text className='type-caption-md text-muted-foreground pt-5 pb-1'>
                    My meal
                  </Text>
                ) : null}
                {picked.map((item, index) => (
                  <AddedProduct
                    key={item.product.id}
                    first={index === 0}
                    product={item.product}
                    draft={draftOf(item)}
                    onChangeDraft={draft => changeGrams(item.product.id, draft)}
                    onRemove={() => removeProduct(item.product.id)}
                  />
                ))}
                <View testID='log-food-options'>
                  {!searching && options.length > 0 ? (
                    <Text className='type-caption-md text-muted-foreground pt-5 pb-1'>
                      Suggested
                    </Text>
                  ) : null}
                  {options.map(product => (
                    <ProductRow
                      key={product.id}
                      name={product.name}
                      toVerify={needsVerification(product)}
                      detail={`${product.brand ? `${product.brand} · ` : ''}${formatAmount(Math.round(product.caloriesKcalPer100g))} kcal / 100 g`}
                      accessibilityLabel={`Add ${product.name}`}
                      onPress={() =>
                        addProduct(product, usualGramsOf(product.id))
                      }
                    />
                  ))}
                  {searching && results.data && options.length === 0 ? (
                    <Text className='type-caption-md text-muted-foreground py-3'>
                      No saved products match.
                    </Text>
                  ) : null}
                  {!searching && allProducts.data?.length === 0 ? (
                    <Text className='type-caption-md text-muted-foreground py-3'>
                      Products you save show up here.
                    </Text>
                  ) : null}
                </View>
              </View>
            </Animated.View>
          ) : null}
          {/* While the search shows, this view moves off screen. If React Native
              unmounts, hides or disables the view, the description field loses
              focus before the search field gets it, and iOS closes and opens the
              keyboard again. */}
          <View
            // With React Native view flattening, a class change creates a new native
            // view, and the field in it loses focus.
            collapsable={false}
            accessibilityElementsHidden={searchOpen}
            importantForAccessibility={
              searchOpen ? 'no-hide-descendants' : 'auto'
            }
            className={cn(
              searchOpen
                ? 'absolute -top-[1000px] right-0 left-0 opacity-0'
                : 'flex-1'
            )}
          >
            <TextInput
              ref={descriptionInput}
              testID='log-food-text-input'
              accessibilityLabel='Describe what you ate'
              autoFocus
              multiline
              textAlignVertical='top'
              value={text}
              onChangeText={value => {
                setText(value);
                setError(null);
              }}
              placeholder={
                'Describe what you ate\n(e.g. Greek yogurt and a handful of blueberries)'
              }
              className='type-heading-lg text-foreground min-h-[84px] flex-1 p-0'
              placeholderTextColorClassName='accent-stone'
              cursorColorClassName='accent-foreground'
            />
          </View>
        </ScrollView>

        <View
          pointerEvents='box-none'
          className={cn(
            'gap-3 px-5 pt-2 pb-3',
            searchOpen && 'absolute right-0 bottom-0 left-0'
          )}
        >
          {error ? (
            <Text
              accessibilityRole='alert'
              testID='log-food-error'
              className='type-caption-md text-destructive'
            >
              {error}
            </Text>
          ) : null}
          {!searchOpen && photos.length > 0 ? (
            <View className='flex-row flex-wrap gap-3 pt-2 pb-3'>
              {photos.map((photo, index) => (
                <View key={photo.uri} className='size-16'>
                  <Image
                    testID={`log-food-photo-${index}`}
                    accessibilityLabel={`Photo ${index + 1} to parse`}
                    source={{ uri: photo.uri }}
                    className='bg-soft-cloud size-16 rounded-md'
                    resizeMode='cover'
                  />
                  <Pressable
                    accessibilityRole='button'
                    accessibilityLabel={`Remove photo ${index + 1}`}
                    onPress={() =>
                      setPhotos(current =>
                        current.filter(item => item.uri !== photo.uri)
                      )
                    }
                    hitSlop={10}
                    className='absolute -top-2 -right-2 active:opacity-60'
                  >
                    <View className='bg-primary size-6 items-center justify-center rounded-full'>
                      <Icon
                        as={X}
                        strokeWidth={3}
                        className='text-primary-foreground size-3'
                      />
                    </View>
                  </Pressable>
                </View>
              ))}
            </View>
          ) : null}
          <View
            pointerEvents='box-none'
            className='flex-row items-center justify-between gap-3'
          >
            {searchOpen ? (
              <View />
            ) : (
              <View className='flex-row gap-2'>
                <CircleButton
                  label='Take a photo'
                  icon={Camera}
                  disabled={!canAddPhoto}
                  onPress={() => {
                    setError(null);
                    attach.mutate('camera');
                  }}
                />
                <CircleButton
                  label='Attach from library'
                  icon={ImageIcon}
                  disabled={!canAddPhoto}
                  onPress={() => {
                    setError(null);
                    attach.mutate('library');
                  }}
                />
              </View>
            )}
            <View className='flex-row gap-2'>
              {retried ? (
                <Pressable
                  testID='log-food-discard'
                  accessibilityRole='button'
                  accessibilityLabel='Discard'
                  onPress={() => {
                    discardPendingEntry(retried.id);
                    close();
                  }}
                  className='border-border h-12 items-center justify-center rounded-full border px-5 active:scale-95 active:opacity-80'
                >
                  <Text className='type-body-strong text-foreground'>
                    Discard
                  </Text>
                </Pressable>
              ) : null}
              <Pressable
                testID='log-food-save-button'
                accessibilityRole='button'
                accessibilityLabel={logKcal ? `Log, ${logKcal}` : 'Log'}
                accessibilityState={{ disabled: !canAdd }}
                disabled={!canAdd}
                onPress={handleAdd}
                className='bg-primary h-12 flex-row items-center gap-2 rounded-full px-5 active:scale-95 active:opacity-80 disabled:opacity-40'
              >
                <Text className='type-body-strong text-primary-foreground'>
                  Log
                </Text>
                {logKcal ? (
                  <Text className='type-body-md text-primary-foreground tabular-nums opacity-60'>
                    {logKcal}
                  </Text>
                ) : null}
              </Pressable>
            </View>
          </View>
        </View>
      </View>
      <KeyboardSpacer />
    </Screen>
  );
}
