import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  createLucideIcon,
  Flame,
  Info,
  LayoutGrid,
  Sparkles,
  SquareX,
  Wrench,
} from 'lucide-react-native';
import { Alert, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import Svg, { Circle, G } from 'react-native-svg';
import { useCSSVariable } from 'uniwind';
import { APP_NAME } from '@workspace/shared/constants';
import { signOut, useSession } from '@/lib/auth';
import {
  setSharesMeals,
  useSharesMeals,
  useShareUsage,
} from '@/lib/privacy-choices';
import { getDisplayVersion } from '@/lib/version';
import {
  BackButton,
  ButtonSecondary,
  FilledIcon,
  Screen,
  ScreenMessage,
  ScrollTitleBar,
  SettingsGroup,
  SettingsRow,
  SettingsSwitchRow,
  useScrollTitle,
} from '@/components/core';
import { db } from '@/db';
import { getEffectiveTargets } from '@/db/queries/targets';
import {
  aiSetupQueryKey,
  modelSetupEnabled,
  readAiSetupSummary,
} from '@/features/ai-setup/ai-setup';
import { DataSettingsGroup } from '@/features/data-transfer/data-settings-group';
import {
  blocksTargetSummary,
  caloriesSummary,
  dailyTargets,
  fatMultiplierOf,
  macrosTargetSummary,
} from '@/features/targets/model';

function useSettingsData() {
  const session = useSession();
  const userId = session.data?.user.id;
  const query = useQuery({
    queryKey: ['nutrition', 'settings', userId],
    enabled: Boolean(userId),
    staleTime: 0,
    refetchOnMount: 'always',
    queryFn: () => {
      if (!userId) throw new Error('An authenticated user is required');
      return {
        saved: getEffectiveTargets(db, { userId, at: new Date() }),
      };
    },
  });
  return { ...query, session, userId };
}

/** The Lucide `Mail` icon with the flap last, so that a fill does not hide it. */
const FilledMail = createLucideIcon('FilledMail', [
  ['rect', { x: '2', y: '4', width: '20', height: '16', rx: '2', key: 'body' }],
  ['path', { d: 'm22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7', key: 'flap' }],
]);

/** The macros in a donut: one third each for protein, carbs and fat. */
function MacroDonut() {
  const colors = [
    useCSSVariable('--color-data-protein'),
    useCSSVariable('--color-data-carbs'),
    useCSSVariable('--color-data-fat'),
  ] as string[];
  const radius = 8;
  const third = (2 * Math.PI * radius) / 3;
  const gap = 1.25;
  return (
    <Svg width={20} height={20} viewBox='0 0 24 24'>
      <G transform='rotate(-90 12 12)'>
        {colors.map((color, index) => (
          <Circle
            key={index}
            cx={12}
            cy={12}
            r={radius}
            fill='none'
            stroke={color}
            strokeWidth={6}
            strokeDasharray={[third - gap, 2 * third + gap]}
            strokeDashoffset={-index * third}
          />
        ))}
      </G>
    </Svg>
  );
}

export function SettingsScreen() {
  const query = useSettingsData();
  const { scrollY, onScroll } = useScrollTitle();
  const { userId } = query;
  const shareMeals = useSharesMeals(userId);
  const [shareUsage, setShareUsage] = useShareUsage();
  const aiSetup = useQuery({
    queryKey: aiSetupQueryKey(userId),
    queryFn: () => {
      if (!userId) throw new Error('An authenticated user is required');
      return readAiSetupSummary(userId);
    },
    enabled: modelSetupEnabled && Boolean(userId),
  });

  const handleLogout = async () => {
    try {
      await signOut();
      if (router.canDismiss()) router.dismissAll();
      router.replace('/(auth)/login');
    } catch (error) {
      Alert.alert('Error', 'Failed to log out');
      console.error(error);
    }
  };

  const header = (
    <ScrollTitleBar
      leading={
        <BackButton
          label='Back'
          onPress={() => {
            if (router.canGoBack()) router.back();
            else router.replace('/');
          }}
        />
      }
      title='Settings'
      scrollY={scrollY}
    />
  );

  if (query.session.isPending || (query.userId && query.isPending)) {
    return (
      <Screen testID='settings-screen' withBottomInset>
        <StatusBar style='light' />
        <View className='flex-1'>
          <ScreenMessage
            testID='settings-loading'
            title='Reading your settings…'
            description='Targets are coming from this device.'
          />
          {header}
        </View>
      </Screen>
    );
  }

  const data = query.data;
  const targets = data ? dailyTargets(data.saved) : undefined;
  const version = getDisplayVersion();

  return (
    <Screen testID='settings-screen' withBottomInset>
      <StatusBar style='light' />
      <View className='flex-1'>
        <Animated.ScrollView
          className='flex-1'
          contentContainerClassName='gap-6 px-4 pt-24 pb-10'
          showsVerticalScrollIndicator={false}
          onScroll={onScroll}
          scrollEventThrottle={16}
        >
          {query.error ? (
            <Text
              accessibilityRole='alert'
              className='type-caption-md text-foreground'
            >
              Your settings could not be read. The local database is still
              intact.
            </Text>
          ) : null}

          <View className='gap-3'>
            <SettingsGroup
              label='Targets'
              footer={
                <View className='py-3'>
                  <ButtonSecondary
                    testID='settings-edit-targets'
                    label='Edit targets'
                    className='bg-control'
                    onPress={() => router.push('/targets')}
                  />
                </View>
              }
            >
              <SettingsRow
                icon={
                  <FilledIcon as={LayoutGrid} className='text-success size-5' />
                }
                title='Blocks'
                value={targets ? blocksTargetSummary(targets) : undefined}
                testID='settings-row-blocks'
              />
              <SettingsRow
                icon={
                  <FilledIcon
                    as={SquareX}
                    cutout
                    className='text-data-fat size-5'
                  />
                }
                title='Fat multiplier'
                value={targets ? `×${fatMultiplierOf(targets)}` : undefined}
                testID='settings-row-fat-multiplier'
              />
              <SettingsRow
                icon={<FilledIcon as={Flame} className='text-warning size-5' />}
                title='Calories'
                value={targets ? caloriesSummary(targets.calories) : undefined}
                testID='settings-row-calories'
              />
              <SettingsRow
                icon={<MacroDonut />}
                title='Macros'
                value={targets ? macrosTargetSummary(targets) : undefined}
                testID='settings-row-macros'
              />
            </SettingsGroup>

            <SettingsGroup label='Account'>
              <SettingsRow
                icon={
                  <FilledIcon
                    as={FilledMail}
                    cutout
                    className='text-info size-5'
                  />
                }
                title='Email'
                value={query.session.data?.user.email}
              />
            </SettingsGroup>

            <SettingsGroup label='Privacy'>
              <SettingsSwitchRow
                title='Share meals and photos'
                description={`${APP_NAME} stores your meal descriptions, photos and results to improve how it reads meals.`}
                value={shareMeals}
                onChange={value => {
                  if (userId) setSharesMeals(userId, value);
                }}
                testID='settings-share-meals'
              />
              <SettingsSwitchRow
                title='Share usage statistics'
                description={`${APP_NAME} sends the names of the screens and actions you use, anonymously, with a random id and without your account or your meals. Error reports are always sent.`}
                value={shareUsage}
                onChange={setShareUsage}
                testID='settings-share-usage'
              />
            </SettingsGroup>

            {userId ? <DataSettingsGroup userId={userId} /> : null}

            <SettingsGroup label='Other'>
              {__DEV__ ? (
                <SettingsRow
                  icon={
                    <FilledIcon as={Wrench} className='size-5 text-teal-400' />
                  }
                  title='Dev tools'
                  href='/dev'
                  testID='settings-row-dev'
                />
              ) : null}
              {__DEV__ ? (
                <SettingsRow
                  icon={
                    <FilledIcon
                      as={Sparkles}
                      className='size-5 text-pink-500'
                    />
                  }
                  title='AI setup'
                  value={
                    modelSetupEnabled
                      ? aiSetup.data
                        ? '1 key set up'
                        : 'No key set up'
                      : undefined
                  }
                  href='/ai-setup'
                  testID='settings-row-ai-setup'
                />
              ) : null}
              <SettingsRow
                icon={
                  <FilledIcon as={Info} cutout className='text-stone size-5' />
                }
                title='App version'
                value={version}
              />
            </SettingsGroup>
          </View>

          <ButtonSecondary
            label='Log out'
            onPress={handleLogout}
            testID='settings-log-out-button'
            className='self-center'
          />
        </Animated.ScrollView>
        {header}
      </View>
    </Screen>
  );
}
