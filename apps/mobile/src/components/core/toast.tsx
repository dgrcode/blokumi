import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { AccessibilityInfo, Pressable, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeInDown,
  FadeOutDown,
} from 'react-native-reanimated';
import { cn } from '@/lib/utils';
import { GlassSurface } from './glass-surface';

/** The time a toast stays on screen. */
const VISIBLE_MS = 5000;

/**
 * A message for the toast. `action` adds a button after the message, for
 * example an undo. `aboveTabBar` lifts the toast over the tab bar, for a
 * toast on a screen that shows the tab bar. `tone: 'danger'` shows the toast
 * in red, for a failure.
 */
export type ToastInput = {
  message: string;
  aboveTabBar?: boolean;
  action?: { label: string; onPress: () => void };
  tone?: 'danger';
};

type Toast = ToastInput & { id: number };

const ToastContext = createContext<(toast: ToastInput) => void>(() => {});

/** Returns a function that shows a toast. A new toast replaces the toast on screen. */
export const useToast = () => useContext(ToastContext);

function ToastView({ toast, onDone }: { toast: Toast; onDone: () => void }) {
  const danger = toast.tone === 'danger';
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(toast.message);
    const timer = setTimeout(onDone, VISIBLE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View
      pointerEvents='box-none'
      className={cn(
        'absolute inset-x-4 items-center',
        toast.aboveTabBar ? 'bottom-safe-offset-22' : 'bottom-safe-offset-4'
      )}
    >
      <Animated.View
        testID='toast'
        entering={FadeInDown.duration(200).easing(
          Easing.bezier(0.23, 1, 0.32, 1)
        )}
        exiting={FadeOutDown.duration(150)}
        className={cn(
          'h-12 max-w-full flex-row items-center rounded-full pl-5',
          toast.action ? 'pr-1' : 'pr-5',
          danger && 'border-destructive border bg-red-950'
        )}
      >
        {danger ? null : <GlassSurface floating />}
        <Text
          numberOfLines={1}
          className={cn(
            'type-body-md shrink',
            danger ? 'text-white' : 'text-foreground'
          )}
        >
          {toast.message}
        </Text>
        {toast.action ? (
          <Pressable
            accessibilityRole='button'
            testID='toast-action'
            onPress={() => {
              onDone();
              toast.action?.onPress();
            }}
            className='h-10 items-center justify-center rounded-full px-4 active:opacity-60'
          >
            <Text
              className={cn(
                'type-body-strong',
                danger ? 'text-white' : 'text-foreground'
              )}
            >
              {toast.action.label}
            </Text>
          </Pressable>
        ) : null}
      </Animated.View>
    </View>
  );
}

/**
 * Shows the toasts of `useToast` over every screen, at the bottom. A toast is
 * as wide as its text, up to the screen width. Mount it once, inside
 * `SafeAreaInsetsSync` and the root layout of expo-router.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const nextId = useRef(0);
  const show = useCallback((input: ToastInput) => {
    nextId.current += 1;
    setToast({ ...input, id: nextId.current });
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {toast ? (
        <ToastView
          key={toast.id}
          toast={toast}
          onDone={() =>
            setToast(current => (current?.id === toast.id ? null : current))
          }
        />
      ) : null}
    </ToastContext.Provider>
  );
}
