import type { ReactNode } from 'react';
import { BlurView } from 'expo-blur';
import { Platform, Text, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedReaction,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useDerivedValue,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { withUniwind } from 'uniwind';
import { MaskedView } from '@/components/ui/masked-view';
import { useReduceTransparency } from './glass-surface';

const EdgeMask = withUniwind(MaskedView);
const EdgeBlur = Platform.OS === 'ios' ? withUniwind(BlurView) : null;

/** The fade of the bar background and of the bar title. */
const barFade = {
  duration: 200,
  easing: Easing.bezier(0.23, 1, 0.32, 1),
  reduceMotion: ReduceMotion.Never,
};

/** Returns a style whose opacity fades to 1 while the `when` worklet returns true, and to 0 while it returns false. `initiallyShown` sets the opacity at mount. */
function useBarFade(when: () => boolean, initiallyShown: boolean) {
  const progress = useSharedValue(initiallyShown ? 1 : 0);
  useAnimatedReaction(when, (now, before) => {
    if (now !== before) progress.set(withTiming(now ? 1 : 0, barFade));
  });
  return useAnimatedStyle(() => ({ opacity: progress.get() }));
}

/**
 * The background of a top bar. While `scrollY` is above 0 it fades in and
 * covers the content under the bar with the page color, most at the top and
 * none a little below the bar. On iOS without Reduce Transparency it also
 * blurs that content.
 */
export function ScrollEdgeBackground({
  scrollY,
}: {
  scrollY: SharedValue<number>;
}) {
  const style = useBarFade(() => {
    'worklet';
    return scrollY.get() > 0;
  }, false);
  const reduceTransparency = useReduceTransparency();
  return (
    <Animated.View
      pointerEvents='none'
      className='absolute inset-x-0 top-0 -bottom-4'
      style={style}
    >
      {EdgeBlur && !reduceTransparency ? (
        <EdgeMask
          className='absolute inset-0'
          maskElement={
            <View className='flex-1 bg-linear-to-b from-black via-black via-75% to-black/0' />
          }
        >
          <EdgeBlur
            className='absolute inset-0'
            tint='systemUltraThinMaterialDark'
            intensity={40}
          />
        </EdgeMask>
      ) : null}
      <View className='from-background via-background/80 to-background/0 absolute inset-0 bg-linear-to-b' />
    </Animated.View>
  );
}

/** The vertical position and height of a view in the page head, relative to the top of the head. */
export type HeadRect = { y: number; height: number };

/** The horizontal padding of the bar (`px-4`), the gap between its items (`gap-3`), and the width of a round bar button (`size-11`). */
const barPadding = 16;
const barGap = 12;
const sideSlot = 44;

/** The largest extra scale of the page title when the user pulls down at the top. */
const titleStretch = 0.1;

/**
 * Returns how much of `rect` is under the bar, from 0 (none) to 1 (all).
 * `headTop` is the top of the page head in the scroll content.
 */
export function coveredFraction(
  rect: HeadRect,
  headTop: number,
  scrollY: number,
  barHeight: number
) {
  'worklet';
  const covered = (scrollY + barHeight - headTop - rect.y) / rect.height;
  return Math.min(1, Math.max(0, covered));
}

/**
 * The scroll state of a page with a large title that moves into a
 * `ScrollTitleBar`. Give `onScroll` to an `Animated.ScrollView`, set
 * `headTop` from the layout of the page head, and set `titleRect` from the
 * layout of the title in the head. `titleStyle` fades the large title as the
 * bar covers it.
 */
export function useScrollTitle() {
  const scrollY = useSharedValue(0);
  const barHeight = useSharedValue(0);
  const headTop = useSharedValue(0);
  const titleRect = useSharedValue<HeadRect | null>(null);
  const reduceMotion = useReducedMotion();
  const titleUnderBar = useDerivedValue(() => {
    const rect = titleRect.get();
    return (
      rect !== null &&
      coveredFraction(rect, headTop.get(), scrollY.get(), barHeight.get()) === 1
    );
  });
  const titleStyle = useAnimatedStyle(() => {
    const rect = titleRect.get();
    const covered = rect
      ? coveredFraction(rect, headTop.get(), scrollY.get(), barHeight.get())
      : 0;
    const pull = Math.max(0, -scrollY.get());
    const scale = reduceMotion ? 1 : 1 + Math.min(titleStretch, pull / 1000);
    return {
      opacity: 1 - covered,
      transform: [{ scale }],
      transformOrigin: 'left top',
    };
  });
  const onScroll = useAnimatedScrollHandler(event => {
    scrollY.set(event.contentOffset.y);
  });
  return {
    scrollY,
    barHeight,
    headTop,
    titleRect,
    titleUnderBar,
    titleStyle,
    onScroll,
  };
}

/**
 * The bar above the scroll view of a page. When the content goes under it,
 * the bar gets a background that fades from the page color to clear. The
 * title shows in the middle while `titleUnderBar` is true. Without
 * `titleUnderBar`, the title always shows and is the page heading. The
 * title keeps the same space on both sides, so it stays centred between
 * `leading` and `trailing` of any width.
 */
export function ScrollTitleBar({
  leading,
  trailing,
  title,
  scrollY,
  titleUnderBar,
  onHeight,
}: {
  leading: ReactNode;
  trailing?: ReactNode;
  title: string;
  scrollY: SharedValue<number>;
  titleUnderBar?: SharedValue<boolean>;
  onHeight?: (height: number) => void;
}) {
  const titleStyle = useBarFade(() => {
    'worklet';
    return titleUnderBar ? titleUnderBar.get() : true;
  }, !titleUnderBar);
  const leadingWidth = useSharedValue(sideSlot);
  const trailingWidth = useSharedValue(sideSlot);
  const titleInset = useAnimatedStyle(() => {
    const inset =
      barPadding + Math.max(leadingWidth.get(), trailingWidth.get()) + barGap;
    return { left: inset, right: inset };
  });
  return (
    <View
      onLayout={event => onHeight?.(event.nativeEvent.layout.height)}
      className='absolute inset-x-0 top-0 flex-row items-center gap-3 px-4 pt-5 pb-4'
    >
      <ScrollEdgeBackground scrollY={scrollY} />
      <Animated.View
        pointerEvents={titleUnderBar ? 'none' : 'box-none'}
        className='absolute top-5 bottom-4 justify-center'
        style={[titleStyle, titleInset]}
      >
        <Text
          accessibilityRole={titleUnderBar ? undefined : 'header'}
          accessibilityElementsHidden={Boolean(titleUnderBar)}
          importantForAccessibility={
            titleUnderBar ? 'no-hide-descendants' : 'auto'
          }
          numberOfLines={1}
          className='type-body-strong text-foreground text-center'
        >
          {title}
        </Text>
      </Animated.View>
      <View
        onLayout={event => leadingWidth.set(event.nativeEvent.layout.width)}
      >
        {leading}
      </View>
      <View className='flex-1' />
      <View
        onLayout={event => trailingWidth.set(event.nativeEvent.layout.width)}
      >
        {trailing}
      </View>
    </View>
  );
}
