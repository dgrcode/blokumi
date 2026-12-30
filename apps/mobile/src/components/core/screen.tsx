import { Children, useLayoutEffect, type ReactNode } from 'react';
import {
  ChevronLeft,
  X,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react-native';
import { Pressable, Text, View } from 'react-native';
import {
  KeyboardAvoidingView,
  KeyboardAwareScrollView,
  useKeyboardHandler,
} from 'react-native-keyboard-controller';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Uniwind, useCSSVariable, withUniwind } from 'uniwind';
import { cn } from '@/lib/utils';
import { Icon } from '@/components/ui/icon';
import { GlassSurface } from './glass-surface';

/**
 * A view that keeps its content above the keyboard, with `className` support.
 *
 * It comes from `react-native-keyboard-controller`. The React Native component
 * of the same name moves the content by zero on Android, because it measures
 * the bottom of the visible window and an edge-to-edge window does not become
 * smaller for the keyboard. See `ReactRootView.checkForKeyboardEvents`.
 *
 * The app must mount `KeyboardProvider` above it. See `app/_layout.tsx`.
 */
export const KeyboardAvoider = withUniwind(KeyboardAvoidingView);

/**
 * A scroll view that scrolls the focused input above the keyboard, with
 * `className` support. It comes from `react-native-keyboard-controller` and
 * also follows the caret of a multiline input. The app must mount
 * `KeyboardProvider` above it.
 */
export const KeyboardAwareScroll = withUniwind(KeyboardAwareScrollView);

/**
 * A space at the bottom of a screen. Its height is the keyboard height, or the
 * home indicator inset when the keyboard is closed. Put it last, below the
 * content to keep above the keyboard.
 *
 * Use it in a modal in place of `KeyboardAvoider`. In a modal on iOS,
 * `react-native-keyboard-controller` (checked with 1.22.7 on iOS 26) sends
 * keyboard events that make `KeyboardAvoider` drop its content behind the
 * keyboard for a few frames at the end of the opening animation.
 */
export function KeyboardSpacer() {
  const { bottom } = useSafeAreaInsets();
  const height = useSharedValue(0);
  const target = useSharedValue(0);
  const closing = useSharedValue(false);
  useKeyboardHandler(
    {
      onStart: e => {
        'worklet';
        target.set(e.height);
        closing.set(e.height < height.get());
        if (closing.get()) {
          height.set(
            withTiming(e.height, {
              duration: e.duration > 0 ? e.duration : 250,
              easing: Easing.bezier(0.32, 0.72, 0, 1),
              reduceMotion: ReduceMotion.Never,
            })
          );
        }
      },
      onMove: e => {
        'worklet';
        if (closing.get()) return;
        if (e.height < target.get() && e.height < height.get()) return;
        height.set(e.height);
      },
      onInteractive: e => {
        'worklet';
        closing.set(false);
        height.set(e.height);
      },
      onEnd: e => {
        'worklet';
        if (closing.get()) {
          closing.set(false);
          return;
        }
        height.set(e.height);
      },
    },
    []
  );
  const animatedStyle = useAnimatedStyle(() => ({
    height: Math.max(height.get(), bottom),
  }));
  return <Animated.View style={animatedStyle} />;
}

/**
 * Copies the safe area insets into Uniwind for the `*-safe` classes when they
 * change. Wrap the app in it once, below the `SafeAreaProvider`. Copy
 * `initialWindowMetrics` into Uniwind before the first render, because this
 * copy comes after it.
 */
export function SafeAreaInsetsSync({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  useLayoutEffect(() => {
    Uniwind.updateInsets(insets);
  }, [insets]);
  return children;
}

type FilledIconProps = LucideProps & {
  as: LucideIcon;
  /** Draws the lines in the card color, so that they show on top of the fill. */
  cutout?: boolean;
};

function FilledIconImpl({
  as: Shape,
  cutout = false,
  color,
  ...props
}: FilledIconProps) {
  const card = useCSSVariable('--color-soft-cloud') as string;
  return (
    <Shape
      color={color}
      fill={color}
      stroke={cutout ? card : color}
      {...props}
    />
  );
}

/** A filled Lucide icon that takes its size and color from `className`. */
export const FilledIcon = withUniwind(FilledIconImpl, {
  size: { fromClassName: 'className', styleProperty: 'width' },
  color: { fromClassName: 'className', styleProperty: 'color' },
});

/**
 * The dark canvas that every screen of the app sits on. Needs `SafeAreaInsetsSync`.
 * Set `withTopInset` to false for a screen that shows in a sheet, below the
 * status bar.
 */
export function Screen({
  children,
  testID,
  className,
  withTopInset = true,
  withBottomInset = false,
}: {
  children: ReactNode;
  testID?: string;
  className?: string;
  withTopInset?: boolean;
  withBottomInset?: boolean;
}) {
  return (
    <View
      testID={testID}
      className={cn(
        'bg-background flex-1',
        withTopInset && 'pt-safe',
        withBottomInset && 'pb-safe',
        className
      )}
    >
      {children}
    </View>
  );
}

export function BackButton({
  label,
  onPress,
  testID,
}: {
  label: string;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={label}
      onPress={onPress}
      className='size-11 items-center justify-center rounded-full active:opacity-70'
    >
      <GlassSurface floating />
      <Icon as={ChevronLeft} className='text-foreground size-6' />
    </Pressable>
  );
}

/** A round button that closes a sheet. It looks like `BackButton`. */
export function CloseButton({
  onPress,
  testID,
  label = 'Cancel',
}: {
  onPress: () => void;
  testID?: string;
  label?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityLabel={label}
      onPress={onPress}
      className='size-11 items-center justify-center rounded-full active:opacity-70'
    >
      <GlassSurface floating />
      <Icon as={X} className='text-foreground size-6' />
    </Pressable>
  );
}

/** A glass pill with a text label, for a secondary action in a top bar. */
export function BarTextButton({
  label,
  onPress,
  testID,
}: {
  label: string;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      onPress={onPress}
      className='h-11 items-center justify-center rounded-full px-5 active:opacity-70'
    >
      <GlassSurface floating />
      <Text className='type-body-md text-foreground'>{label}</Text>
    </Pressable>
  );
}

/** The pill of the main action at the end of a top bar. It fills while the action is on. */
export function BarActionButton({
  label,
  disabled,
  onPress,
  testID,
}: {
  label: string;
  disabled: boolean;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole='button'
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={cn(
        'h-11 items-center justify-center rounded-full px-5 active:opacity-70',
        disabled ? 'bg-soft-cloud' : 'bg-primary'
      )}
    >
      <Text
        className={cn(
          'type-body-md',
          disabled ? 'text-muted-foreground' : 'text-primary-foreground'
        )}
      >
        {label}
      </Text>
    </Pressable>
  );
}

export function SectionLabel({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <Text className={cn('type-label-caps text-muted-foreground', className)}>
      {children}
    </Text>
  );
}

/** A titled, rounded group of settings rows, with a line between each pair of rows. */
export function SettingsGroup({
  label,
  children,
  footer,
}: {
  label: string;
  children: ReactNode;
  /** Content below the rows, with no line above it. */
  footer?: ReactNode;
}) {
  return (
    <View className='bg-soft-cloud rounded-3xl px-4 py-1'>
      <Text
        accessibilityRole='header'
        className='type-caption-md text-muted-foreground pt-3'
      >
        {label}
      </Text>
      {Children.toArray(children).map((row, index) => (
        <View key={index} className={cn(index > 0 && 'border-border border-t')}>
          {row}
        </View>
      ))}
      {footer}
    </View>
  );
}

/** A full-screen loading, empty or error message. */
export function ScreenMessage({
  title,
  description,
  actionLabel,
  onAction,
  testID,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  testID: string;
}) {
  return (
    <View
      testID={testID}
      className='flex-1 items-center justify-center gap-3 px-8 py-12'
    >
      <Text className='type-heading-lg text-foreground text-center'>
        {title}
      </Text>
      <Text className='type-body-md text-muted-foreground max-w-[320px] text-center'>
        {description}
      </Text>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole='button'
          onPress={onAction}
          className='bg-primary mt-3 h-12 items-center justify-center rounded-full px-8 active:opacity-80'
        >
          <Text className='type-body-strong text-primary-foreground'>
            {actionLabel}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}
