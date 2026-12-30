import { Pressable, Text } from 'react-native';
import { cn } from '@/lib/utils';

type ButtonProps = {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
  className?: string;
};

export function ButtonPrimary({
  label,
  onPress,
  disabled,
  testID,
  className,
}: ButtonProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        'bg-primary h-12 items-center justify-center rounded-full px-8 active:scale-95 active:opacity-80 disabled:opacity-40',
        className
      )}
    >
      <Text
        className='type-body-strong text-primary-foreground'
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function ButtonSecondary({
  label,
  onPress,
  disabled,
  testID,
  className,
}: ButtonProps) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        'bg-soft-cloud h-12 items-center justify-center rounded-full px-8 active:scale-95 active:opacity-80 disabled:opacity-40',
        className
      )}
    >
      <Text className='type-body-strong text-foreground' numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/** A toggle pill. The active state inverts to an ink fill. */
export function QuickAddChip({
  label,
  active = false,
  onPress,
  disabled,
  testID,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
  disabled?: boolean;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        'h-10 items-center justify-center rounded-full border px-4 active:opacity-80 disabled:opacity-40',
        active ? 'bg-primary border-primary' : 'bg-background border-border'
      )}
    >
      <Text
        className={cn(
          'type-caption-md',
          active ? 'text-primary-foreground' : 'text-foreground'
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}
