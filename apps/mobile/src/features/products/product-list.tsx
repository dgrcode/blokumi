import { useRef } from 'react';
import { Search, X } from 'lucide-react-native';
import {
  Pressable,
  Text,
  TextInput,
  View,
  type TextInputInstance,
  type TextInputProps,
} from 'react-native';
import { formatAmount } from '@/lib/format';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/icon';
import { VerifiedBadge } from '@/features/log-food/verified-badge';

/**
 * A product with its name, a verified badge, and one line of detail. The full
 * row is the button.
 */
export function ProductRow({
  name,
  toVerify,
  detail,
  accessibilityLabel,
  testID,
  onPress,
}: {
  name: string;
  toVerify: boolean;
  /** The line under the name, for example "Brand · 97 kcal / 100 g". */
  detail: string;
  accessibilityLabel: string;
  testID?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      className='flex-row items-center gap-3 py-3 active:opacity-60'
    >
      <View className='min-w-0 flex-1 gap-0.5'>
        <View className='flex-row items-center gap-1.5'>
          <Text
            className='type-body-strong text-foreground shrink'
            numberOfLines={1}
          >
            {name}
          </Text>
          {toVerify ? null : <VerifiedBadge />}
        </View>
        <Text
          className='type-caption-md text-muted-foreground tabular-nums'
          numberOfLines={1}
        >
          {detail}
        </Text>
      </View>
    </Pressable>
  );
}

/** A search result with its name, optional descriptor, and calories. */
export function ProductSearchResultRow({
  name,
  descriptor,
  kcal,
  toVerify,
  disabled,
  testID,
  onPress,
}: {
  name: string;
  descriptor?: string | null;
  kcal: number;
  toVerify?: boolean;
  disabled?: boolean;
  testID: string;
  onPress: () => void;
}) {
  const calories = formatAmount(Math.round(kcal));

  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityState={{ disabled }}
      accessibilityLabel={[
        name,
        descriptor,
        `${calories} kcal`,
        toVerify ? 'to verify' : null,
      ]
        .filter(Boolean)
        .join(', ')}
      disabled={disabled}
      onPress={onPress}
      className='border-border active:bg-soft-cloud min-h-12 flex-row items-center gap-3 border-b px-1 py-3 disabled:opacity-40'
    >
      <View className='min-w-0 flex-1 gap-0.5'>
        <View className='flex-row items-center gap-1.5'>
          {toVerify ? (
            <View
              testID={`${testID}-to-verify`}
              className='bg-info size-2 rounded-full'
            />
          ) : null}
          <Text
            numberOfLines={1}
            className='type-body-strong text-foreground min-w-0 flex-1'
          >
            {name}
          </Text>
        </View>
        {descriptor ? (
          <Text
            numberOfLines={1}
            className='type-caption-md text-muted-foreground'
          >
            {descriptor}
          </Text>
        ) : null}
      </View>
      <Text className='type-body-strong text-foreground tabular-nums'>
        {calories}{' '}
        <Text className='type-caption-md text-muted-foreground'>kcal</Text>
      </Text>
    </Pressable>
  );
}

/** A search input with a button that clears it. The button shows only when the input has text. */
export function ProductSearchField({
  value,
  onChangeText,
  onFocusChange,
  testID,
  autoFocus,
  label = 'Search products',
  placeholder = label,
  onSubmitEditing,
  className,
}: {
  value: string;
  onChangeText: (value: string) => void;
  onFocusChange?: (focused: boolean) => void;
  testID?: string;
  autoFocus?: boolean;
  label?: string;
  className?: string;
} & Pick<TextInputProps, 'placeholder' | 'onSubmitEditing'>) {
  const input = useRef<TextInputInstance>(null);

  return (
    <View
      className={cn(
        'bg-soft-cloud h-12 flex-row items-center gap-2 rounded-3xl px-4',
        className
      )}
    >
      <Icon as={Search} className='text-muted-foreground size-5' />
      <TextInput
        ref={input}
        testID={testID}
        accessibilityLabel={label}
        value={value}
        onChangeText={onChangeText}
        onFocus={() => onFocusChange?.(true)}
        onBlur={() => onFocusChange?.(false)}
        placeholder={placeholder}
        onSubmitEditing={onSubmitEditing}
        returnKeyType={onSubmitEditing ? 'search' : undefined}
        autoCorrect={false}
        autoFocus={autoFocus}
        textAlignVertical='center'
        className='type-input text-foreground h-full min-w-0 flex-1 p-0'
        placeholderTextColorClassName='accent-stone'
        cursorColorClassName='accent-foreground'
      />
      {value ? (
        <Pressable
          accessibilityRole='button'
          accessibilityLabel='Clear search'
          testID={testID ? `${testID}-clear` : undefined}
          onPress={() => {
            onChangeText('');
            input.current?.focus();
          }}
          className='-mr-3 size-11 items-center justify-center active:opacity-60'
        >
          <View className='bg-secondary size-7 items-center justify-center rounded-full'>
            <Icon as={X} className='text-foreground size-4' strokeWidth={2.5} />
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}
