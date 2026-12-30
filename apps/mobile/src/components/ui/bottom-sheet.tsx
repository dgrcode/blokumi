import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import {
  Keyboard,
  Modal,
  Pressable,
  View,
  type KeyboardEvent,
} from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { withUniwind } from 'uniwind';
import { cn } from '@/lib/utils';
import { Text } from '@/components/ui/text';

export interface BottomSheetAction {
  label: string;
  disabled?: boolean;
  /** When true, the press runs `onPress` and the sheet stays open. */
  keepOpen?: boolean;
  onPress?: () => void;
}

interface BottomSheetProps {
  visible: boolean;
  actions?: BottomSheetAction[];
  /**
   * The body of the sheet. A function receives `dismiss`, which closes the
   * sheet with its exit animation and then calls `then`.
   */
  content?: ReactNode | ((dismiss: (then?: () => void) => void) => ReactNode);
  description?: ReactNode;
  /**
   * Places the sheet as far from the bottom edge of the screen as from the
   * side edges, over the home indicator.
   */
  floating?: boolean;
  /** Extra classes for the card that holds `content`. */
  contentClassName?: string;
  dismissable?: boolean;
  /**
   * When true, the sheet fills most of the screen height and `content` takes
   * the space that the actions leave. The sheet stays in place when the
   * keyboard opens, so the keyboard covers the bottom of the content.
   */
  tall?: boolean;
  onClose: () => void;
}

const SLIDE_DISTANCE = 500;
const ENTER_DURATION = 250;
const EXIT_DURATION = 220;
const KEYBOARD_DURATION = 250;
/** A downward drag longer than this, in px, closes the sheet on release. */
const DRAG_CLOSE_DISTANCE = 80;
/** A downward fling faster than this, in px/s, closes the sheet on release. */
const DRAG_CLOSE_VELOCITY = 800;

const SheetGestureRoot = withUniwind(GestureHandlerRootView);

export function BottomSheet({
  visible,
  actions,
  content,
  description,
  contentClassName,
  floating = false,
  dismissable = true,
  tall = false,
  onClose,
}: BottomSheetProps) {
  const hasActions = Boolean(actions?.length);
  const hasContent = Boolean(content);
  const hasDescription = Boolean(description);
  const showsCancel = dismissable && hasActions;
  if (!hasContent && !hasDescription && !hasActions) {
    throw new Error('BottomSheet requires content, a description, or actions.');
  }
  if (!dismissable && !hasActions) {
    throw new Error(
      'Non-dismissable BottomSheet requires at least one action.'
    );
  }

  const translateY = useSharedValue(SLIDE_DISTANCE);
  const keyboardOffset = useSharedValue(0);
  const backdropOpacity = useSharedValue(0);

  const entered = useRef(false);

  useEffect(
    () => () => {
      entered.current = false;
    },
    [visible]
  );

  const enter = () => {
    if (!visible || entered.current) return;
    entered.current = true;
    translateY.value = withTiming(0, {
      duration: ENTER_DURATION,
      easing: Easing.out(Easing.cubic),
    });
    backdropOpacity.value = withTiming(1, { duration: ENTER_DURATION });
  };

  useEffect(() => {
    if (!visible || tall) {
      keyboardOffset.value = 0;
      return;
    }

    const handleKeyboardShow = (event: KeyboardEvent) => {
      keyboardOffset.value = withTiming(
        Math.max(0, event.endCoordinates.height),
        {
          duration: event.duration || KEYBOARD_DURATION,
          easing: Easing.out(Easing.cubic),
        }
      );
    };
    const handleKeyboardHide = (event: KeyboardEvent) => {
      keyboardOffset.value = withTiming(0, {
        duration: event.duration || KEYBOARD_DURATION,
        easing: Easing.out(Easing.cubic),
      });
    };

    const subscriptions = [
      Keyboard.addListener('keyboardWillShow', handleKeyboardShow),
      Keyboard.addListener('keyboardDidShow', handleKeyboardShow),
      Keyboard.addListener('keyboardWillHide', handleKeyboardHide),
      Keyboard.addListener('keyboardDidHide', handleKeyboardHide),
    ];
    return () => {
      subscriptions.forEach(subscription => subscription.remove());
    };
  }, [keyboardOffset, tall, visible]);

  const dismiss = (callback?: () => void) => {
    const onDone = () => {
      onClose();
      callback?.();
    };
    translateY.value = withTiming(
      SLIDE_DISTANCE,
      { duration: EXIT_DURATION, easing: Easing.in(Easing.cubic) },
      () => scheduleOnRN(onDone)
    );
    backdropOpacity.value = withTiming(0, { duration: EXIT_DURATION });
  };

  const dismissIfAllowed = () => {
    if (dismissable) {
      dismiss();
    }
  };

  const draggable = dismissable && !tall;
  const drag = useMemo(
    () =>
      Gesture.Pan()
        .enabled(draggable)
        .activeOffsetY(10)
        .failOffsetY(-10)
        .onUpdate(event => {
          translateY.value = Math.max(0, event.translationY);
        })
        .onEnd(event => {
          if (
            event.translationY > DRAG_CLOSE_DISTANCE ||
            event.velocityY > DRAG_CLOSE_VELOCITY
          ) {
            scheduleOnRN(dismiss);
          } else {
            translateY.value = withSpring(0, {
              duration: 300,
              dampingRatio: 1,
              velocity: event.velocityY,
            });
          }
        }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [draggable]
  );

  const backdropStyle = useAnimatedStyle(() => ({
    opacity: backdropOpacity.value,
  }));

  const sheetStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value - keyboardOffset.value }],
  }));

  return (
    <Modal
      visible={visible}
      transparent
      animationType='none'
      statusBarTranslucent
      onRequestClose={dismissIfAllowed}
    >
      <SheetGestureRoot className='flex-1'>
        <View className={cn('flex-1 justify-end', !floating && 'pb-safe')}>
          <Animated.View className='absolute inset-0' style={backdropStyle}>
            <Pressable
              className='bg-overlay flex-1'
              onPress={dismissIfAllowed}
            />
          </Animated.View>

          <GestureDetector gesture={drag}>
            <Animated.View
              style={sheetStyle}
              onLayout={enter}
              className={cn(
                'flex gap-3',
                tall && 'h-[85%]',
                floating ? 'pb-3' : 'pb-4'
              )}
            >
              {hasDescription && (
                <View className='bg-raised mx-3 overflow-hidden rounded-2xl'>
                  <Text className='type-body-md text-foreground px-5 py-5'>
                    {description}
                  </Text>
                </View>
              )}

              {hasContent && (
                <View
                  className={cn(
                    'bg-raised mx-3 overflow-hidden rounded-2xl',
                    tall && 'flex-1',
                    contentClassName
                  )}
                >
                  {typeof content === 'function' ? content(dismiss) : content}
                </View>
              )}

              {actions?.length && actions.length > 0 && (
                <View className='bg-raised mx-3 overflow-hidden rounded-2xl'>
                  {actions?.map((action, i) => (
                    <View key={action.label}>
                      {i > 0 && <View className='bg-border mx-4 h-px' />}
                      <Pressable
                        disabled={action.disabled}
                        onPress={() =>
                          action.keepOpen
                            ? action.onPress?.()
                            : dismiss(action.onPress)
                        }
                        className='py-4 active:opacity-60'
                      >
                        <Text
                          className={`type-body-md text-center ${action.disabled ? 'text-muted-foreground' : 'text-foreground'}`}
                        >
                          {action.label}
                        </Text>
                      </Pressable>
                    </View>
                  ))}
                </View>
              )}

              {showsCancel && (
                <View className='bg-raised mx-3 overflow-hidden rounded-2xl'>
                  <Pressable
                    onPress={() => dismiss()}
                    className='py-4 active:opacity-60'
                  >
                    <Text className='type-body-strong text-foreground text-center'>
                      Cancel
                    </Text>
                  </Pressable>
                </View>
              )}
            </Animated.View>
          </GestureDetector>
        </View>
      </SheetGestureRoot>
    </Modal>
  );
}
