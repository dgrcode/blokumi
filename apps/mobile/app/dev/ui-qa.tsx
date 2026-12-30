import { Redirect, router } from 'expo-router';
import {
  MessageSquare,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react-native';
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
  useToast,
  type ToastInput,
} from '@/components/core';

/** Development only. A list of items. A tap on an item shows a piece of UI. */

const toasts: {
  title: string;
  icon: LucideIcon;
  iconClassName: string;
  toast: ToastInput;
}[] = [
  {
    title: 'Toast',
    icon: MessageSquare,
    iconClassName: 'text-blue-500',
    toast: {
      message: 'Removed Greek yogurt',
      action: { label: 'Undo', onPress: () => {} },
    },
  },
  {
    title: 'Danger toast',
    icon: TriangleAlert,
    iconClassName: 'text-red-500',
    toast: {
      message: 'The weight of Greek yogurt was not saved.',
      tone: 'danger',
    },
  },
];

function UiQa() {
  const { scrollY, onScroll } = useScrollTitle();
  const showToast = useToast();
  return (
    <Screen>
      <View className='flex-1'>
        <Animated.ScrollView
          className='flex-1'
          contentContainerClassName='gap-4 px-4 pt-24 pb-10'
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          <SettingsGroup label='Toasts'>
            {toasts.map(item => (
              <SettingsRow
                key={item.title}
                icon={
                  <FilledIcon
                    as={item.icon}
                    className={`size-5 ${item.iconClassName}`}
                  />
                }
                title={item.title}
                onPress={() => showToast(item.toast)}
              />
            ))}
          </SettingsGroup>
        </Animated.ScrollView>
        <ScrollTitleBar
          leading={
            <BackButton
              label='Dev'
              onPress={() => {
                if (router.canGoBack()) router.back();
                else router.replace('/dev');
              }}
            />
          }
          title='UI QA'
          scrollY={scrollY}
        />
      </View>
    </Screen>
  );
}

export default function UiQaRoute() {
  return __DEV__ ? <UiQa /> : <Redirect href='/' />;
}
