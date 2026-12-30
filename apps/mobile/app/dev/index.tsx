import { Redirect, router } from 'expo-router';
import { Database, Palette } from 'lucide-react-native';
import { View } from 'react-native';
import Animated from 'react-native-reanimated';
import {
  BackButton,
  FilledIcon,
  Screen,
  ScrollTitleBar,
  SettingsGroup,
  SettingsRow,
  useScrollTitle,
} from '@/components/core';

/** Development only. A list of the dev tools. */

function Dev() {
  const { scrollY, onScroll } = useScrollTitle();
  return (
    <Screen>
      <View className='flex-1'>
        <Animated.ScrollView
          className='flex-1'
          contentContainerClassName='gap-4 px-4 pt-24 pb-10'
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          <SettingsGroup label='Data'>
            <SettingsRow
              icon={
                <FilledIcon as={Database} className='size-5 text-amber-500' />
              }
              title='Local database'
              href='/dev/local-database'
              testID='dev-row-local-database'
            />
          </SettingsGroup>
          <SettingsGroup label='Checks'>
            <SettingsRow
              icon={
                <FilledIcon as={Palette} className='size-5 text-violet-400' />
              }
              title='UI QA'
              href='/dev/ui-qa'
              testID='dev-row-ui-qa'
            />
          </SettingsGroup>
        </Animated.ScrollView>
        <ScrollTitleBar
          leading={
            <BackButton
              label='Back'
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.replace('/settings');
              }}
            />
          }
          title='Dev'
          scrollY={scrollY}
        />
      </View>
    </Screen>
  );
}

export default function DevRoute() {
  return __DEV__ ? <Dev /> : <Redirect href='/' />;
}
