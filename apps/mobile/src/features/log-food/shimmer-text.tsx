import { useEffect, useState } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useCSSVariable, withUniwind } from 'uniwind';
import { MaskedView } from '@/components/ui/masked-view';

const Gradient = withUniwind(LinearGradient);

/** The width of the light, as a share of the text's width. */
const bandShare = 0.6;
/** The duration of one pass of the light, from the left edge to the right edge. */
const passMs = 1400;
/** The pause between two passes. */
const restMs = 350;

/**
 * Text with a light that moves through its letters from left to right, again
 * and again. Between passes, the text is dimmed. When Reduce Motion is on, the
 * text is dimmed and does not move.
 *
 * Give it the same typography classes as the text that it replaces, so that the
 * lines break at the same words.
 */
export function ShimmerText({
  text,
  className,
  numberOfLines,
}: {
  text: string;
  className: string;
  /** Cuts the text with an ellipsis, as a Text with the same prop would. */
  numberOfLines?: number;
}) {
  const reduceMotion = useReducedMotion();
  const light = useCSSVariable('--color-foreground') as string;
  const [width, setWidth] = useState(0);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (reduceMotion || width === 0) return;
    progress.set(0);
    progress.set(
      withRepeat(
        withDelay(
          restMs,
          withTiming(1, { duration: passMs, easing: Easing.linear })
        ),
        -1
      )
    );
    return () => cancelAnimation(progress);
  }, [progress, reduceMotion, width]);

  const band = width * bandShare;
  const bandStyle = useAnimatedStyle(() => ({
    width: band,
    transform: [{ translateX: -band + progress.get() * (width + band) }],
  }));

  return (
    <MaskedView
      pointerEvents='none'
      onLayout={event => setWidth(event.nativeEvent.layout.width)}
      maskElement={
        <Text className={className} numberOfLines={numberOfLines}>
          {text}
        </Text>
      }
    >
      <View className='bg-foreground/35'>
        <Text
          className={`${className} opacity-0`}
          numberOfLines={numberOfLines}
        >
          {text}
        </Text>
        {reduceMotion || width === 0 ? null : (
          <Animated.View
            style={bandStyle}
            className='absolute top-0 bottom-0 left-0'
          >
            <Gradient
              colors={[`${light}00`, light, `${light}00`]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              className='flex-1'
            />
          </Animated.View>
        )}
      </View>
    </MaskedView>
  );
}
