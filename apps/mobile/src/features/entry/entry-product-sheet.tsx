import { useState } from 'react';
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { Repeat, Trash2 } from 'lucide-react-native';
import { FlatList, Pressable, Text, View } from 'react-native';
import { formatAmount } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  MacroName,
  macroStyles,
  ScreenMessage,
  SectionLabel,
} from '@/components/core';
import { BottomSheet } from '@/components/ui/bottom-sheet';
import { Icon } from '@/components/ui/icon';
import { db } from '@/db';
import { replaceEntryProduct } from '@/db/queries/entries';
import { listMatchingProducts } from '@/db/queries/products';
import type { Product } from '@/db/schema';
import {
  ProductSearchField,
  ProductSearchResultRow,
} from '@/features/products/product-list';
import { needsVerification } from '@/features/products/product-view';
import type { EntryRow } from './entry-table';

type Step =
  | { kind: 'actions' }
  | { kind: 'search' }
  | { kind: 'compare'; product: Product };

type Macros = {
  kcal: number;
  protein: number;
  carbohydrate: number;
  fat: number;
};

/** The rows and units of the swap comparison. */
const macroLines: {
  key: keyof Macros;
  label: string;
  dotClassName: string;
  unit: string;
}[] = [
  {
    key: 'kcal',
    label: 'Calories',
    dotClassName: 'bg-data-calories',
    unit: 'kcal',
  },
  {
    key: 'protein',
    label: 'Protein',
    dotClassName: macroStyles.protein.fill,
    unit: 'g',
  },
  {
    key: 'carbohydrate',
    label: 'Carbs',
    dotClassName: macroStyles.carbohydrate.fill,
    unit: 'g',
  },
  { key: 'fat', label: 'Fat', dotClassName: macroStyles.fat.fill, unit: 'g' },
];

function rowMacros(row: EntryRow): Macros {
  return {
    kcal: row.kcal,
    protein: row.protein,
    carbohydrate: row.carbohydrate,
    fat: row.fat,
  };
}

function productMacros(product: Product, grams: number): Macros {
  const scale = grams / 100;
  return {
    kcal: product.caloriesKcalPer100g * scale,
    protein: product.proteinGramsPer100g * scale,
    carbohydrate: product.carbohydrateGramsPer100g * scale,
    fat: product.fatGramsPer100g * scale,
  };
}

function sumMacros(list: Macros[]): Macros {
  return list.reduce(
    (sum, item) => ({
      kcal: sum.kcal + item.kcal,
      protein: sum.protein + item.protein,
      carbohydrate: sum.carbohydrate + item.carbohydrate,
      fat: sum.fat + item.fat,
    }),
    { kcal: 0, protein: 0, carbohydrate: 0, fat: 0 }
  );
}

function formatMacro(key: keyof Macros, value: number) {
  return formatAmount(
    key === 'kcal' ? Math.round(value) : Math.round(value * 10) / 10
  );
}

/** The display format for values from the product label. */
const labelAmount = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
});

/**
 * Returns a function that points an entry product of the entry at another product.
 * `onError` receives a message when the write fails.
 */
export function useReplaceEntryProduct({
  entryId,
  userId,
  onError,
}: {
  entryId: string | undefined;
  userId: string | undefined;
  onError: (message: string) => void;
}) {
  const replace = useMutation({
    mutationFn: async (input: {
      entryProductId: string;
      productId: string;
    }) => {
      if (!userId || !entryId)
        throw new Error('An entry and a user are required');
      replaceEntryProduct(db, { userId, entryId, ...input });
    },
  });
  return async (entryProductId: string, productId: string) => {
    try {
      await replace.mutateAsync({ entryProductId, productId });
    } catch {
      onError('The product was not replaced.');
    }
  };
}

function ActionsContent({
  row,
  onOpen,
  onReplace,
  onRemove,
}: {
  row: EntryRow;
  onOpen: () => void;
  onReplace: () => void;
  onRemove: () => void;
}) {
  const nutrition = productMacros(row.product.product, 100);
  return (
    <View testID='entry-product-actions' className='px-4 pt-2 pb-4'>
      <View className='bg-muted-foreground/40 h-1 w-9 self-center rounded-full' />
      <Text
        accessibilityRole='header'
        numberOfLines={2}
        className='type-heading-lg text-foreground mt-5 text-center'
      >
        {row.product.productName}
      </Text>
      <Text className='type-caption-md text-muted-foreground mt-1 text-center'>
        {labelAmount.format(nutrition.kcal)} kcal per 100 g
      </Text>
      <View className='mt-4 flex-row'>
        {macroLines
          .filter(line => line.key !== 'kcal')
          .map(({ key, label, dotClassName, unit }) => (
            <View key={key} className='flex-1 items-center gap-0.5'>
              <MacroName
                name={label}
                dotClassName={dotClassName}
                className='type-caption-md text-muted-foreground'
              />
              <Text className='type-body-strong text-foreground tabular-nums'>
                {labelAmount.format(nutrition[key])}{' '}
                <Text className='type-caption-md text-muted-foreground'>
                  {unit}
                </Text>
              </Text>
            </View>
          ))}
      </View>
      <View className='mt-5 gap-2'>
        <Pressable
          accessibilityRole='button'
          testID='entry-product-swap'
          onPress={onReplace}
          className='bg-primary h-12 flex-row items-center justify-center gap-2 rounded-full active:opacity-80'
        >
          <Icon as={Repeat} className='text-primary-foreground size-4' />
          <Text className='type-body-strong text-primary-foreground'>Swap</Text>
        </Pressable>
        <Pressable
          accessibilityRole='button'
          testID='entry-product-details'
          onPress={onOpen}
          className='bg-secondary h-12 items-center justify-center rounded-full active:opacity-70'
        >
          <Text className='type-body-strong text-foreground'>Details</Text>
        </Pressable>
      </View>
      <Pressable
        accessibilityRole='button'
        testID='entry-product-remove'
        onPress={onRemove}
        className='mt-2 h-12 flex-row items-center justify-center gap-2 rounded-full active:opacity-60'
      >
        <Icon as={Trash2} className='text-destructive size-4' />
        <Text className='type-body-strong text-destructive'>
          Remove from meal
        </Text>
      </Pressable>
    </View>
  );
}

function SearchContent({
  userId,
  current,
  onPick,
}: {
  userId: string;
  current: Product;
  onPick: (product: Product) => void;
}) {
  const [search, setSearch] = useState('');
  const query = useQuery({
    queryKey: ['products', 'library', userId, search],
    placeholderData: keepPreviousData,
    queryFn: () => listMatchingProducts(db, { userId, query: search }),
  });
  const shown = (query.data ?? []).filter(product => product.id !== current.id);
  const searching = Boolean(search) || query.isPlaceholderData;

  return (
    <View testID='entry-product-search' className='flex-1 gap-3 px-4 pt-4'>
      <Text className='type-heading-md text-foreground' numberOfLines={1}>
        Replace {current.name}
      </Text>
      <ProductSearchField
        testID='entry-product-search-field'
        value={search}
        onChangeText={setSearch}
      />
      <FlatList
        data={shown}
        keyExtractor={product => product.id}
        className='flex-1'
        contentContainerClassName='pb-4'
        keyboardShouldPersistTaps='handled'
        ListHeaderComponent={
          shown.length > 0 ? (
            <Text className='type-caption-md text-muted-foreground px-1 pb-1 text-right'>
              Per 100 g
            </Text>
          ) : undefined
        }
        renderItem={({ item }) => (
          <ProductSearchResultRow
            testID={`product-row-${item.id}`}
            name={item.name}
            descriptor={item.brand}
            kcal={item.caloriesKcalPer100g}
            toVerify={needsVerification(item)}
            onPress={() => onPick(item)}
          />
        )}
        ListEmptyComponent={
          query.isPending ? undefined : query.error ? (
            <ScreenMessage
              testID='entry-product-search-error'
              title='Products could not be read.'
              description='The local database is still intact. Try reading it again.'
              actionLabel='Try again'
              onAction={() => query.refetch()}
            />
          ) : (
            <ScreenMessage
              testID='entry-product-search-empty'
              title={
                searching ? 'No products match.' : 'No other products yet.'
              }
              description={
                searching
                  ? 'Try another name, brand, tag or barcode.'
                  : 'Save another product to replace this one.'
              }
            />
          )
        }
      />
    </View>
  );
}

function CompareContent({
  row,
  rows,
  product,
}: {
  row: EntryRow;
  rows: EntryRow[];
  product: Product;
}) {
  const beforeProduct = rowMacros(row);
  const beforeTotal = sumMacros(rows.map(rowMacros));
  const afterProduct = productMacros(product, row.grams);
  const afterTotal = sumMacros(
    rows.map(item =>
      item.product.id === row.product.id ? afterProduct : rowMacros(item)
    )
  );
  const columns = [
    {
      key: 'product-before',
      scope: 'Product',
      label: 'Before',
      values: beforeProduct,
    },
    {
      key: 'product-after',
      scope: 'Product',
      label: 'After',
      values: afterProduct,
    },
    {
      key: 'entry-before',
      scope: 'Meal total',
      label: 'Before',
      values: beforeTotal,
    },
    {
      key: 'entry-after',
      scope: 'Meal total',
      label: 'After',
      values: afterTotal,
    },
  ];

  return (
    <View testID='entry-product-compare' className='gap-4 px-5 py-5'>
      <Text className='type-heading-md text-foreground'>
        {row.product.productName} → {product.name}
      </Text>

      <View>
        <View className='flex-row gap-1'>
          <View className='w-20' />
          <SectionLabel className='flex-1 text-center'>Product</SectionLabel>
          <SectionLabel className='flex-1 text-center'>Meal total</SectionLabel>
        </View>
        <View className='border-border flex-row gap-1 border-b pb-1'>
          <View className='w-20' />
          {columns.map(column => (
            <Text
              key={column.key}
              className='type-caption-sm text-muted-foreground flex-1 text-right'
            >
              {column.label}
            </Text>
          ))}
        </View>
        {macroLines.map(line => (
          <View
            key={line.key}
            className='border-border flex-row items-center gap-1 border-b py-2'
          >
            <View className='w-20'>
              <MacroName
                name={line.key === 'kcal' ? 'kcal' : `${line.label} (g)`}
                dotClassName={line.dotClassName}
                className='type-caption-md'
              />
            </View>
            {columns.map(column => {
              const amount = formatMacro(line.key, column.values[line.key]);
              return (
                <Text
                  key={column.key}
                  accessibilityLabel={`${column.scope}, ${column.label.toLowerCase()}, ${line.label.toLowerCase()}: ${amount} ${line.unit}`}
                  className={cn(
                    'type-caption-md flex-1 text-right tabular-nums',
                    column.label === 'After'
                      ? 'text-foreground'
                      : 'text-muted-foreground'
                  )}
                >
                  {amount}
                </Text>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

/**
 * A bottom sheet for one entry product of an entry. It starts with the actions:
 * swap the product, open its details, or remove it from the entry. A replacement
 * pick shows the change to the entry product and to the entry total before
 * `onReplace`.
 */
export function EntryProductSheet({
  row,
  rows,
  userId,
  onClose,
  onOpen,
  onReplace,
  onRemove,
}: {
  row: EntryRow;
  rows: EntryRow[];
  userId: string;
  onClose: () => void;
  onOpen: () => void;
  onReplace: (productId: string) => void;
  onRemove: () => void;
}) {
  const [step, setStep] = useState<Step>({ kind: 'actions' });
  const current = row.product.product;

  return (
    <BottomSheet
      visible
      tall={step.kind === 'search'}
      floating={step.kind === 'actions'}
      contentClassName={step.kind === 'actions' ? 'rounded-4xl' : undefined}
      onClose={onClose}
      content={dismiss =>
        step.kind === 'actions' ? (
          <ActionsContent
            row={row}
            onOpen={() => dismiss(onOpen)}
            onReplace={() => setStep({ kind: 'search' })}
            onRemove={() => dismiss(onRemove)}
          />
        ) : step.kind === 'search' ? (
          <SearchContent
            userId={userId}
            current={current}
            onPick={product => setStep({ kind: 'compare', product })}
          />
        ) : (
          <CompareContent row={row} rows={rows} product={step.product} />
        )
      }
      actions={
        step.kind === 'compare'
          ? [{ label: 'Replace', onPress: () => onReplace(step.product.id) }]
          : undefined
      }
    />
  );
}
