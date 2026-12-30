import { View } from 'react-native';
import { AnalyticsScreen } from '@/features/analytics/analytics-screen';
import { HomeScreen } from '@/features/home/home-screen';
import { ProductLibraryScreen } from '@/features/products/product-library-screen';
import { TabBar } from '@/features/tab-pager/tab-bar';
import { TabPager } from '@/features/tab-pager/tab-pager';

function renderProducts(
  active: boolean,
  onSearchFocusChange: (focused: boolean) => void
) {
  return (
    <ProductLibraryScreen
      active={active}
      onSearchFocusChange={onSearchFocusChange}
    />
  );
}

export default function TabPagerRoute() {
  return (
    <View className='flex-1'>
      <TabPager
        home={<HomeScreen />}
        analytics={<AnalyticsScreen />}
        products={renderProducts}
      />
      <TabBar />
    </View>
  );
}
