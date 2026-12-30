import '../global.css';
import { useEffect, useMemo } from 'react';
import { PortalHost } from '@rn-primitives/portal';
import { QueryClientProvider } from '@tanstack/react-query';
import { DarkTheme, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { LogBox } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { useReducedMotion } from 'react-native-reanimated';
import { initialWindowMetrics } from 'react-native-safe-area-context';
import { Uniwind, useCSSVariable, withUniwind } from 'uniwind';
import { useSession } from '@/lib/auth';
import { useAppFonts } from '@/lib/fonts';
import { installMockFetch } from '@/lib/mock-fetch';
import { queryClient } from '@/lib/query-client';
import { trpc, trpcClient } from '@/lib/trpc';
import { AppErrorBoundary } from '@/components/app-error-boundary';
import { SafeAreaInsetsSync, ToastProvider } from '@/components/core';
import { MigrationGate } from '@/components/migration-gate';
import { PostHogProvider } from '@/components/posthog-provider';
import { db } from '@/db';
import migrations from '@/db/migrations';
import { useSafeMigrations } from '@/db/use-safe-migrations';

installMockFetch();
void SplashScreen.preventAutoHideAsync();
// The splash stays until Home has its data (see `LogDay`), or until this time ends.
setTimeout(SplashScreen.hide, 3000);
Uniwind.setTheme('dark');
if (initialWindowMetrics) Uniwind.updateInsets(initialWindowMetrics.insets);
// react-native-keyboard-controller 1.22 passes dependency arrays to Reanimated
// hooks, and Reanimated 4.7 warns about them in dev builds.
LogBox.ignoreLogs(['[Reanimated] Dependencies should only be used on the web']);

const GestureRoot = withUniwind(GestureHandlerRootView);

export default function RootLayout() {
  const { success, error } = useSafeMigrations(db, migrations);
  const session = useSession();
  const reduceMotion = useReducedMotion();
  const pushAnimation = reduceMotion ? 'fade' : 'slide_from_right';
  const [fontsLoaded, fontError] = useAppFonts();
  const background = useCSSVariable('--color-background') as string;
  const raised = useCSSVariable('--color-raised') as string;
  const navigationTheme = useMemo(
    () => ({
      ...DarkTheme,
      colors: { ...DarkTheme.colors, background, card: background },
    }),
    [background]
  );
  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(background);
  }, [background]);
  const fontsReady = fontsLoaded || Boolean(fontError);
  const signedOut = success && !session.isPending && !session.data;
  useEffect(() => {
    if (error || (fontsReady && signedOut)) SplashScreen.hide();
  }, [error, fontsReady, signedOut]);

  if (!fontsReady) return null;

  return (
    <GestureRoot className='flex-1'>
      <AppErrorBoundary>
        <SafeAreaInsetsSync>
          <KeyboardProvider>
            <trpc.Provider client={trpcClient} queryClient={queryClient}>
              <QueryClientProvider client={queryClient}>
                <PostHogProvider>
                  <MigrationGate success={success} error={error}>
                    <ThemeProvider value={navigationTheme}>
                      <ToastProvider>
                        <Stack
                          screenOptions={{
                            headerShown: false,
                          }}
                        >
                          <Stack.Screen name='(app)' />
                          <Stack.Screen name='(auth)' />
                          <Stack.Protected
                            guard={session.isPending || Boolean(session.data)}
                          >
                            <Stack.Screen
                              name='settings'
                              options={{ animation: pushAnimation }}
                            />
                            <Stack.Screen
                              name='targets'
                              options={{ animation: pushAnimation }}
                            />
                            <Stack.Screen
                              name='ai-setup'
                              options={{ animation: pushAnimation }}
                            />
                          </Stack.Protected>
                          <Stack.Screen
                            name='product/[id]/edit'
                            options={{ presentation: 'modal' }}
                          />
                          <Stack.Screen
                            name='product/pick'
                            options={{
                              presentation: 'formSheet',
                              sheetAllowedDetents: [0.6, 1],
                              sheetGrabberVisible: true,
                              contentStyle: { backgroundColor: raised },
                            }}
                          />
                          <Stack.Screen
                            name='product/[id]/outdated'
                            options={{ presentation: 'modal' }}
                          />
                          <Stack.Screen
                            name='log-food'
                            options={{
                              presentation: 'fullScreenModal',
                              animation: reduceMotion ? 'fade' : 'default',
                            }}
                          />
                        </Stack>
                      </ToastProvider>
                    </ThemeProvider>
                  </MigrationGate>
                  <StatusBar style='light' />
                  <PortalHost />
                </PostHogProvider>
              </QueryClientProvider>
            </trpc.Provider>
          </KeyboardProvider>
        </SafeAreaInsetsSync>
      </AppErrorBoundary>
    </GestureRoot>
  );
}
