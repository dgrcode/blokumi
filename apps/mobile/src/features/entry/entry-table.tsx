import { useEffect, useRef, useState } from 'react';
import { queryOptions, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import {
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputInstance,
} from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  ReduceMotion,
  useReducedMotion,
} from 'react-native-reanimated';
import { macroMetrics, type MacroTotals } from '@workspace/shared/utils/blocks';
import { useSession } from '@/lib/auth';
import { parseDraftNumber } from '@/lib/draft-number';
import { formatAmount } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
  cardLayoutTransition,
  CardTitle,
  ExpandToggle,
  macroStyles,
} from '@/components/core';
import { Icon } from '@/components/ui/icon';
import { db } from '@/db';
import { getEntryDetail, type EntryDetailProduct } from '@/db/queries/entries';
import { VerifiedBadge } from '@/features/log-food/verified-badge';
import { MacrosCard } from '@/features/products/macros-card';
import { needsVerification } from '@/features/products/product-view';

/**
 * The entry `id` of a user, with its slot and products. The data is null when
 * the entry does not exist, unless the query already has data: then it keeps
 * that data.
 */
function entryDetailQuery(userId: string | undefined, id: string | undefined) {
  return queryOptions({
    queryKey: ['nutrition', 'entry', userId, id],
    enabled: Boolean(userId && id),
    queryFn: ({ client, queryKey }) => {
      if (!userId || !id) throw new Error('An entry and a user are required');
      const detail = getEntryDetail(db, { userId, id });
      return detail ?? client.getQueryData<typeof detail>(queryKey) ?? null;
    },
  });
}

export function useEntryDetail(id: string | undefined) {
  const session = useSession();
  const userId = session.data?.user.id;
  const { data, error, isPending, refetch } = useQuery(
    entryDetailQuery(userId, id)
  );
  return {
    data,
    error,
    isPending,
    refetch,
    userId,
    sessionPending: session.isPending,
  };
}

/**
 * Returns a function that reads an entry into the cache and then opens its
 * screen, so the screen opens with its data.
 */
export function useOpenEntry() {
  const session = useSession();
  const userId = session.data?.user.id;
  const queryClient = useQueryClient();
  return async (id: string) => {
    await queryClient.fetchQuery(entryDetailQuery(userId, id)).catch(() => {});
    router.push({ pathname: '/entry/[id]', params: { id } });
  };
}

export function openProductDetail(productId: string) {
  router.push({ pathname: '/product/[id]', params: { id: productId } });
}

export type EntryRow = {
  product: EntryDetailProduct;
  grams: number;
  protein: number;
  carbohydrate: number;
  fat: number;
  kcal: number;
};

/** The macros of an entry product, scaled to `grams`. */
export function entryRow(product: EntryDetailProduct, grams: number): EntryRow {
  const scale = grams / product.amountGrams;
  return {
    product,
    grams,
    protein: product.proteinGrams * scale,
    carbohydrate: product.carbohydrateGrams * scale,
    fat: product.fatGrams * scale,
    kcal: product.caloriesKcal * scale,
  };
}

function sumRows(rows: EntryRow[]) {
  return rows.reduce(
    (sum, row) => ({
      protein: sum.protein + row.protein,
      carbohydrate: sum.carbohydrate + row.carbohydrate,
      fat: sum.fat + row.fat,
      kcal: sum.kcal + row.kcal,
    }),
    { protein: 0, carbohydrate: 0, fat: 0, kcal: 0 }
  );
}

const rounded = (value: number) => formatAmount(Math.round(value));

/** The macros of `total` as VoiceOver reads them. */
export function macroTotalsSpeech(total: MacroTotals) {
  return [
    ...macroMetrics.map(
      metric => `${macroStyles[metric].name} ${rounded(total[metric])} grams`
    ),
    `${rounded(total.kcal)} kcal`,
  ].join(', ');
}

/** The macros of a row as VoiceOver reads them. */
function macroSpeech(row: Omit<EntryRow, 'product'>) {
  return `${rounded(row.grams)} grams, ${macroTotalsSpeech(row)}`;
}

/** A number in the foreground color, then its unit in the muted color. */
function Amount({
  value,
  unit,
  className,
}: {
  value: number;
  unit: string;
  className: string;
}) {
  return (
    <Text
      numberOfLines={1}
      className={cn('text-foreground tabular-nums', className)}
    >
      {rounded(value)}
      <Text className='text-muted-foreground'> {unit}</Text>
    </Text>
  );
}

/** The kcal and the grams of each macro in the entry, in a card. */
export function EntrySummaryCard({ rows }: { rows: EntryRow[] }) {
  const total = sumRows(rows);
  return <MacrosCard kcal={total.kcal} grams={total} />;
}

/** The fade of the bars when they show. */
const barsEntering = FadeIn.duration(180).reduceMotion(ReduceMotion.System);

/** How a product row appears when the user adds it to the entry. */
const rowEntering = FadeIn.duration(200)
  .easing(Easing.bezier(0.23, 1, 0.32, 1))
  .reduceMotion(ReduceMotion.System);

const isVerified = (row: EntryRow) => !needsVerification(row.product.product);

/** The name of the product on one line, and the verified badge. */
function ProductName({ row }: { row: EntryRow }) {
  return (
    <View className='min-w-0 flex-1 flex-row items-center gap-1.5'>
      <Text className='type-body-md text-foreground shrink' numberOfLines={1}>
        {row.product.productName}
      </Text>
      {isVerified(row) ? <VerifiedBadge size={14} /> : null}
    </View>
  );
}

/** The largest value of each column. Each bar shows its value against this one. */
function columnMax(rows: MacroTotals[]): MacroTotals {
  const max = (key: keyof MacroTotals) =>
    Math.max(0, ...rows.map(row => row[key]));
  return {
    kcal: max('kcal'),
    protein: max('protein'),
    carbohydrate: max('carbohydrate'),
    fat: max('fat'),
  };
}

/** The width transition of a bar, after `delay` ms. */
const barTransition = (delay: number) =>
  `width 320ms cubic-bezier(0.23, 1, 0.32, 1) ${delay}ms`;

/** The stagger between the bars of two rows, in ms. */
export const rowStagger = 40;

/**
 * A bar filled to `fraction`. With a `growDelay`, the fill grows from 0 after
 * that delay in ms. A later change of `fraction` animates with no delay.
 */
function GrowBar({
  fraction,
  fillClassName,
  growDelay,
}: {
  fraction: number;
  fillClassName: string;
  growDelay?: number;
}) {
  const reduced = useReducedMotion();
  const [grown, setGrown] = useState(reduced || growDelay === undefined);
  const [delay, setDelay] = useState(grown ? 0 : (growDelay ?? 0));
  const [shownFraction, setShownFraction] = useState(fraction);
  if (shownFraction !== fraction) {
    setShownFraction(fraction);
    setDelay(0);
  }
  useEffect(() => {
    if (grown) return;
    const frame = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(frame);
  }, [grown]);
  const width =
    `${Math.round(Math.min(1, Math.max(0, fraction)) * 100)}%` as const;
  return (
    <View accessible={false} className='bg-secondary relative h-2 rounded-full'>
      <Animated.View
        className={cn('absolute top-0 left-0 h-2 rounded-full', fillClassName)}
        style={{
          width: grown ? width : '0%',
          transition: reduced ? 'none' : barTransition(delay),
        }}
      />
    </View>
  );
}

function CompareCell({
  value,
  unit,
  max,
  wide,
  fillClassName,
  growDelay,
}: {
  value: number;
  unit: string;
  max: number;
  wide?: boolean;
  fillClassName: string;
  growDelay?: number;
}) {
  return (
    <View className={cn('min-w-0 gap-1.5', wide ? 'flex-[1.4]' : 'flex-1')}>
      <Amount
        value={value}
        unit={unit}
        className={cn(
          'type-caption-md',
          Math.round(value) === 0 && 'opacity-50'
        )}
      />
      <GrowBar
        fraction={max > 0 ? value / max : 0}
        fillClassName={fillClassName}
        growDelay={growDelay}
      />
    </View>
  );
}

/**
 * The grams of an entry product as a field. On each change, `onChange` gets the typed
 * grams, or `undefined` when the text is not a number above 0. When editing
 * ends, the field shows `row.grams` and calls `onEndEditing`.
 */
function GramsField({
  row,
  onChange,
  onEndEditing,
}: {
  row: EntryRow;
  onChange: (grams: number | undefined) => void;
  onEndEditing: () => void;
}) {
  /** The typed text. `undefined` when the field shows `row.grams`. */
  const [draft, setDraft] = useState<string>();
  const input = useRef<TextInputInstance>(null);
  const change = (text: string) => {
    setDraft(text);
    const grams = parseDraftNumber(text);
    onChange(grams !== undefined && grams > 0 ? grams : undefined);
  };
  return (
    // No line height: on iOS, a TextInput with a line height shows its digits lower than the unit.
    <Pressable
      accessible={false}
      onPress={() => input.current?.focus()}
      className='h-9 w-[84px] flex-row items-center'
    >
      <TextInput
        ref={input}
        accessibilityLabel={`Grams of ${row.product.productName}`}
        value={draft ?? String(Math.round(row.grams * 10) / 10)}
        onChangeText={change}
        onEndEditing={() => {
          setDraft(undefined);
          onEndEditing();
        }}
        keyboardType='decimal-pad'
        selectTextOnFocus
        className='type-input text-foreground h-full flex-1 p-0 text-right tabular-nums'
        cursorColorClassName='accent-foreground'
      />
      <Text className='type-input text-muted-foreground ml-1'>g</Text>
    </Pressable>
  );
}

/**
 * A bar for the kcal and for each macro of `total`, against `max`. The bars
 * fade in when they mount. See `GrowBar` for `growDelay`. With no `onPress`,
 * the bars do not respond to a press.
 */
export function MacroBars({
  total,
  max,
  growDelay,
  onPress,
}: {
  total: MacroTotals;
  max: MacroTotals;
  growDelay?: number;
  onPress?: () => void;
}) {
  return (
    <Animated.View entering={barsEntering}>
      <Pressable
        accessible={false}
        disabled={!onPress}
        onPress={onPress}
        className='flex-row gap-3 active:opacity-60'
      >
        <CompareCell
          value={total.kcal}
          unit='kcal'
          max={max.kcal}
          wide
          fillClassName='bg-data-calories'
          growDelay={growDelay}
        />
        {macroMetrics.map(metric => (
          <CompareCell
            key={metric}
            value={total[metric]}
            unit='g'
            max={max[metric]}
            fillClassName={macroStyles[metric].fill}
            growDelay={growDelay}
          />
        ))}
      </Pressable>
    </Animated.View>
  );
}

const speechName = (row: EntryRow) =>
  `${row.product.productName}${isVerified(row) ? ', verified' : ''}`;

type RowProps = {
  row: EntryRow;
  onPress: () => void;
  onChangeGrams: (grams: number | undefined) => void;
  onEndEditingGrams: () => void;
};

/**
 * One entry product of the entry. The name and the grams stay in the same
 * place when the bars show or hide. With `showBars`, a bar for kcal and each
 * macro shows below them.
 */
function ProductRow({
  row,
  first,
  showBars,
  max,
  growDelay,
  onPress,
  onChangeGrams,
  onEndEditingGrams,
}: RowProps & {
  first: boolean;
  showBars: boolean;
  max: MacroTotals;
  growDelay?: number;
}) {
  return (
    <Animated.View
      layout={cardLayoutTransition}
      entering={rowEntering}
      className={cn(
        'pt-1.5',
        showBars ? 'pb-3.5' : 'pb-1.5',
        !first && 'border-border border-t'
      )}
    >
      <View className='flex-row items-center gap-3'>
        <Pressable
          accessibilityRole='button'
          accessibilityLabel={
            showBars
              ? `${speechName(row)}, ${macroSpeech(row)}`
              : speechName(row)
          }
          onPress={onPress}
          hitSlop={{ top: 4, bottom: 4 }}
          className='min-h-9 min-w-0 flex-1 flex-row items-center active:opacity-60'
        >
          <ProductName row={row} />
        </Pressable>
        <GramsField
          row={row}
          onChange={onChangeGrams}
          onEndEditing={onEndEditingGrams}
        />
      </View>
      {showBars ? (
        <MacroBars
          total={row}
          max={max}
          growDelay={growDelay}
          onPress={onPress}
        />
      ) : null}
    </Animated.View>
  );
}

/**
 * The entry products of the entry. With `showBars`, each bar shows the value of the
 * entry product against the largest entry product in the same column. A change of
 * `showBars` resizes the card. When the bars show, they fade in and grow from
 * 0, one row after the other.
 */
export function EntryProducts({
  rows,
  showBars,
  onChangeShowBars,
  onPressRow,
  onChangeGrams,
  onEndEditingGrams,
}: {
  rows: EntryRow[];
  showBars: boolean;
  onChangeShowBars: (value: boolean) => void;
  onPressRow: (row: EntryRow) => void;
  onChangeGrams: (row: EntryRow, grams: number | undefined) => void;
  onEndEditingGrams: () => void;
}) {
  const [firstRowIds] = useState(
    () => new Set(rows.map(row => row.product.id))
  );
  /** `showBars` at mount, or `null` after it changes once. */
  const [barsAtMount, setBarsAtMount] = useState<boolean | null>(showBars);
  if (barsAtMount !== null && barsAtMount !== showBars) setBarsAtMount(null);
  const max = columnMax(rows);
  return (
    <Animated.View
      layout={cardLayoutTransition}
      className='bg-soft-cloud overflow-hidden rounded-3xl px-4 py-2'
    >
      <View className='flex-row items-center justify-between gap-3 py-2'>
        <CardTitle>Products</CardTitle>
        <ExpandToggle
          testID='entry-bars-toggle'
          accessibilityLabel='Show bars'
          value={showBars}
          onChange={onChangeShowBars}
        />
      </View>
      {rows.map((row, index) => (
        <ProductRow
          key={row.product.id}
          row={row}
          first={index === 0}
          showBars={showBars}
          max={max}
          growDelay={
            barsAtMount !== null && firstRowIds.has(row.product.id)
              ? undefined
              : index * rowStagger
          }
          onPress={() => onPressRow(row)}
          onChangeGrams={grams => onChangeGrams(row, grams)}
          onEndEditingGrams={onEndEditingGrams}
        />
      ))}
    </Animated.View>
  );
}

/** A button that adds a product to the entry. */
export function AddProductButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      testID='entry-add-product'
      accessibilityRole='button'
      accessibilityLabel='Add a product'
      onPress={onPress}
      className='bg-soft-cloud h-12 flex-row items-center justify-center gap-2 rounded-full active:opacity-70'
    >
      <Icon as={Plus} className='text-foreground size-5' />
      <Text className='type-body-md text-foreground'>Add a product</Text>
    </Pressable>
  );
}
