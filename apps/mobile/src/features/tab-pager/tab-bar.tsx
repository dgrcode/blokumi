import { useLayoutEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { I18nManager, Pressable, View } from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';
import { isLocalDate, toLocalDateKey } from '@/lib/local-date';
import { cn } from '@/lib/utils';
import { GlassSurface } from '@/components/core';
import { Icon } from '@/components/ui/icon';
import {
  reselectPage,
  showPage,
  tabPages,
  useTabPage,
  type TabPage,
} from './page-store';

const tabIconPaths: Record<TabPage, string> = {
  home: 'M10.7 2.8a2 2 0 0 1 2.6 0L21 9.3a2 2 0 0 1 .7 1.5v8.7a2.5 2.5 0 0 1-2.5 2.5H15v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5H4.8a2.5 2.5 0 0 1-2.5-2.5v-8.7A2 2 0 0 1 3 9.3l7.7-6.5Z',
  analytics: [
    'M4 12h3a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z',
    'M10.5 8h3a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1Z',
    'M17 3h3a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z',
  ].join(' '),
  products: [
    'M7 2.5h10a2.5 2.5 0 0 1 2 1l2 2.7a2.5 2.5 0 0 1 .5 1.5V19a2.5 2.5 0 0 1-2.5 2.5H5A2.5 2.5 0 0 1 2.5 19V7.7a2.5 2.5 0 0 1 .5-1.5l2-2.7a2.5 2.5 0 0 1 2-1Z',
    'M7.5 10h1.7a2.8 2.8 0 0 0 5.6 0h1.7a4.5 4.5 0 0 1-9 0Z',
  ].join(' '),
};

function TabIcon({ name, color }: { name: TabPage; color: string }) {
  return (
    <Svg width={26} height={26} viewBox='0 0 24 24'>
      <Path d={tabIconPaths[name]} fill={color} fillRule='evenodd' />
    </Svg>
  );
}

/** The label and the Maestro testID of the tab of each page. */
const tabs: Record<TabPage, { label: string; testID: string }> = {
  home: { label: 'Home', testID: 'home-button' },
  analytics: { label: 'Analytics', testID: 'analytics-button' },
  products: { label: 'Products', testID: 'products-button' },
};

const tabDiameter = 54;
const tabGap = 6;
const tabButtonShape = 'size-[54px] shrink-0 rounded-full';
const tabIndicatorTiming = {
  duration: 140,
  easing: Easing.bezier(0.77, 0, 0.175, 1),
  reduceMotion: ReduceMotion.System,
};

function TabIndicator({ index }: { index: number }) {
  const offset = index * (tabDiameter + tabGap) * (I18nManager.isRTL ? -1 : 1);
  const position = useSharedValue(offset);

  useLayoutEffect(() => {
    position.set(withTiming(offset, tabIndicatorTiming));
  }, [offset, position]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: position.get() }],
  }));

  return (
    <Animated.View
      pointerEvents='none'
      className={cn(
        tabButtonShape,
        'border-foreground/15 bg-foreground/[0.17] absolute start-0 top-0 border'
      )}
      style={animatedStyle}
    />
  );
}

/**
 * The bottom navigation of the tab pager. It floats above the content. It
 * reads the `date` parameter of the route that renders it.
 */
export function TabBar() {
  const router = useRouter();
  const [foreground, mutedForeground] = useCSSVariable([
    '--color-foreground',
    '--color-muted-foreground',
  ]) as [string, string];
  const { date } = useLocalSearchParams<{ date?: string }>();
  const activePage = useTabPage(state => state.page);
  const logDate =
    activePage === 'home' &&
    isLocalDate(date) &&
    date < toLocalDateKey(new Date())
      ? date
      : undefined;

  return (
    <View
      pointerEvents='box-none'
      className='px-safe pb-safe absolute inset-x-0 bottom-0 z-10'
    >
      <View
        pointerEvents='box-none'
        className='mx-4 flex-row items-center justify-between gap-2 pt-2'
      >
        <View accessibilityRole='tablist' className='shrink-0 rounded-full p-1'>
          <GlassSurface floating />
          <View className='relative flex-row gap-1.5'>
            <TabIndicator index={tabPages.indexOf(activePage)} />
            {tabPages.map(page => {
              const focused = page === activePage;

              return (
                <Pressable
                  key={page}
                  testID={tabs[page].testID}
                  accessibilityRole='tab'
                  accessibilityState={{ selected: focused }}
                  accessibilityLabel={tabs[page].label}
                  onPress={() => {
                    if (focused && !(page === 'home' && logDate)) {
                      reselectPage(page);
                      return;
                    }
                    showPage(page, date !== undefined);
                  }}
                  className={cn(
                    tabButtonShape,
                    'active:bg-foreground/10 items-center justify-center',
                    !focused && 'bg-foreground/[0.04]'
                  )}
                >
                  <TabIcon
                    name={page}
                    color={focused ? foreground : mutedForeground}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>
        <Pressable
          testID='tab-add-button'
          accessibilityRole='button'
          accessibilityLabel={
            activePage === 'products' ? 'New product' : 'Log food'
          }
          onPress={() => {
            if (activePage === 'products') {
              router.push('/product/new');
            } else {
              router.push({
                pathname: '/log-food',
                params: {
                  date: logDate,
                  ...(activePage === 'analytics' && { from: 'analytics' }),
                },
              });
            }
          }}
          className='bg-primary size-[62px] shrink-0 items-center justify-center rounded-full active:opacity-75'
        >
          <Icon
            as={Plus}
            className='text-primary-foreground size-7'
            strokeWidth={2.5}
          />
        </Pressable>
      </View>
    </View>
  );
}
