import { useCallback, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSession } from '@/lib/auth';
import { formatClock, formatDayLabel } from '@/lib/local-date';
import { useResetOnBlur } from '@/lib/use-reset-on-blur';
import {
  BackButton,
  Screen,
  ScreenMessage,
  ScrollTitleBar,
  SettingsGroup,
  useScrollTitle,
} from '@/components/core';
import { db } from '@/db';
import { recentAgentActivity } from '@/db/queries/agents';
import {
  activityDescription,
  activityTitle,
  groupActivityByDay,
} from './activity';
import { modelSetupEnabled } from './ai-setup';
import { ModelSetupSection } from './model-setup-section';

export function AiSetupScreen() {
  const session = useSession();
  const { scrollY, onScroll } = useScrollTitle();
  const userId = session.data?.user.id;
  const [formKey, setFormKey] = useState(0);
  useResetOnBlur(useCallback(() => setFormKey(current => current + 1), []));
  const query = useQuery({
    queryKey: ['nutrition', 'agent-activity', userId],
    enabled: Boolean(userId),
    queryFn: () => {
      if (!userId) throw new Error('An authenticated user is required');
      return recentAgentActivity(db, { userId, limit: 12 });
    },
  });

  const close = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/settings');
  };
  const header = (
    <ScrollTitleBar
      leading={<BackButton label='Back' onPress={close} />}
      title='AI setup'
      scrollY={scrollY}
    />
  );

  if (session.isPending || query.isPending) {
    return (
      <Screen testID='ai-setup-screen' withBottomInset>
        <StatusBar style='light' />
        <View className='flex-1'>
          <ScreenMessage
            testID='ai-setup-loading'
            title='Reading agent activity…'
            description='Recent agent activity is coming from this device.'
          />
          {header}
        </View>
      </Screen>
    );
  }

  if (query.error || !query.data) {
    return (
      <Screen testID='ai-setup-screen' withBottomInset>
        <StatusBar style='light' />
        <View className='flex-1'>
          <ScreenMessage
            testID='ai-setup-error'
            title='Agent activity could not be read.'
            description='The local database is still intact. Try reading it again.'
            actionLabel='Try again'
            onAction={() => query.refetch()}
          />
          {header}
        </View>
      </Screen>
    );
  }

  const days = groupActivityByDay(query.data);

  return (
    <Screen testID='ai-setup-screen' withBottomInset>
      <StatusBar style='light' />
      <View className='flex-1'>
        <Animated.ScrollView
          className='flex-1'
          contentContainerClassName='grow gap-6 px-4 pt-24 pb-10'
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          {modelSetupEnabled && userId ? (
            <ModelSetupSection key={formKey} userId={userId} />
          ) : null}

          {days.length === 0 ? (
            <ScreenMessage
              testID='ai-setup-empty'
              title='No agent activity yet.'
              description='Food and products that agents add show up here.'
            />
          ) : (
            <View className='gap-4'>
              {days.map(day => (
                <SettingsGroup
                  key={day.localDate}
                  label={formatDayLabel(day.localDate)}
                >
                  {day.items.map((item, index) => (
                    <View key={index} className='flex-row gap-3 py-3'>
                      <View className='min-w-0 flex-1 gap-0.5'>
                        <Text className='type-body-strong text-foreground'>
                          {activityTitle(item)}
                        </Text>
                        <Text className='type-caption-md text-muted-foreground'>
                          {activityDescription(item)}
                        </Text>
                      </View>
                      <Text className='type-caption-md text-muted-foreground tabular-nums'>
                        {formatClock(item.at)}
                      </Text>
                    </View>
                  ))}
                </SettingsGroup>
              ))}
            </View>
          )}
        </Animated.ScrollView>
        {header}
      </View>
    </Screen>
  );
}
