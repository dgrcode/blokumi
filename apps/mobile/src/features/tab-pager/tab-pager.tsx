import { memo, useMemo, useState, type ReactNode } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { projectSwipe, rubberband } from '@/lib/page-motion';
import {
  pagePosition,
  selectPage,
  slideToPage,
  tabPages,
  useTabPage,
} from './page-store';

type ProductsRender = (
  active: boolean,
  onSearchFocusChange: (focused: boolean) => void
) => ReactNode;

/**
 * The Products page. With the same props, it renders again only when Products
 * becomes active or inactive.
 */
const ProductsPage = memo(function ProductsPage({
  render,
  onSearchFocusChange,
}: {
  render: ProductsRender;
  onSearchFocusChange: (focused: boolean) => void;
}) {
  const active = useTabPage(state => state.page === 'products');
  return render(active, onSearchFocusChange);
});

export function TabPager({
  home,
  analytics,
  products,
}: {
  home: ReactNode;
  analytics: ReactNode;
  products: ProductsRender;
}) {
  const { width } = useWindowDimensions();
  const params = useLocalSearchParams<{ date?: string }>();
  const hasDate = params.date !== undefined;
  const page = useTabPage(state => state.page);
  const pageIndex = tabPages.indexOf(page);
  const lastPageIndex =
    page === 'home' ? tabPages.indexOf('analytics') : tabPages.length - 1;
  const [searchFocused, setSearchFocused] = useState(false);
  const start = useSharedValue(0);
  const startIndex = useSharedValue(pageIndex);

  const pan = useMemo(
    () =>
      Gesture.Pan()
        .enabled(page !== 'products' || !searchFocused)
        .activeOffsetX(page === 'home' ? -12 : [-12, 12])
        .failOffsetY([-12, 12])
        .onStart(event => {
          cancelAnimation(pagePosition);
          const position = -pagePosition.get() * width;
          start.set(position - event.translationX);
          startIndex.set(Math.round(pagePosition.get()));
        })
        .onUpdate(event => {
          const raw = start.get() + event.translationX;
          const min = -lastPageIndex * width;
          const max = 0;
          const position =
            raw > max
              ? max + rubberband(raw - max, width)
              : raw < min
                ? min - rubberband(min - raw, width)
                : raw;
          pagePosition.set(-position / width);
        })
        .onEnd((event, success) => {
          if (!success) {
            slideToPage(pageIndex, 0, false);
            return;
          }
          const resting =
            -pagePosition.get() * width + projectSwipe(event.velocityX);
          const first = Math.max(0, startIndex.get() - 1);
          const last = Math.min(lastPageIndex, startIndex.get() + 1);
          const next = Math.min(
            last,
            Math.max(first, Math.round(-resting / width))
          );
          const destination = tabPages[next]!;
          slideToPage(
            next,
            -event.velocityX / width,
            destination === 'analytics' && hasDate
          );
          scheduleOnRN(selectPage, destination, hasDate);
        }),
    [
      hasDate,
      lastPageIndex,
      page,
      pageIndex,
      searchFocused,
      start,
      startIndex,
      width,
    ]
  );

  const rowStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: -pagePosition.get() * width }],
  }));

  return (
    <GestureDetector gesture={pan}>
      <View className='bg-background flex-1 overflow-hidden'>
        <Animated.View className='w-[300%] flex-1 flex-row' style={rowStyle}>
          <View
            className='flex-1'
            accessibilityElementsHidden={page !== 'home'}
            importantForAccessibility={
              page === 'home' ? 'auto' : 'no-hide-descendants'
            }
          >
            {home}
          </View>
          <View
            className='flex-1'
            accessibilityElementsHidden={page !== 'analytics'}
            importantForAccessibility={
              page === 'analytics' ? 'auto' : 'no-hide-descendants'
            }
          >
            {analytics}
          </View>
          <View
            className='flex-1'
            accessibilityElementsHidden={page !== 'products'}
            importantForAccessibility={
              page === 'products' ? 'auto' : 'no-hide-descendants'
            }
          >
            <ProductsPage
              render={products}
              onSearchFocusChange={setSearchFocused}
            />
          </View>
        </Animated.View>
      </View>
    </GestureDetector>
  );
}
