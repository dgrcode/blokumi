import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams } from 'expo-router';
import { Text, View } from 'react-native';
import { useSession } from '@/lib/auth';
import { toLocalDateKey } from '@/lib/local-date';
import { Screen } from '@/components/core';
import { fixtures, isFixtureName } from '@/features/dev/seed';

/**
 * Development only. `blokumi-dev://dev/seed?fixture=<name>` adds a fixture from
 * `fixtures` for the signed-in user, then shows `dev-seed-done`.
 */
function Seed() {
  const { fixture } = useLocalSearchParams<{ fixture?: string }>();
  const session = useSession();
  const userId = session.data?.user.id;
  const queryClient = useQueryClient();
  const started = useRef(false);
  const [error, setError] = useState<string>();
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!userId || started.current || !isFixtureName(fixture)) return;
    started.current = true;
    const fail = (cause: unknown) =>
      setError(cause instanceof Error ? cause.message : String(cause));
    try {
      fixtures[fixture](userId, toLocalDateKey(new Date()));
    } catch (cause) {
      fail(cause);
      return;
    }
    queryClient
      .invalidateQueries()
      .then(() => setDone(true))
      .catch(fail);
  }, [fixture, userId, queryClient]);

  const message =
    error ??
    (isFixtureName(fixture)
      ? undefined
      : `Unknown fixture "${fixture ?? ''}".`) ??
    (done
      ? 'Added the fixture.'
      : session.isPending || userId
        ? 'Adding the fixture…'
        : 'Sign in first.');

  return (
    <Screen testID='dev-seed-screen'>
      <View className='flex-1 items-center justify-center px-6'>
        <Text
          testID={done ? 'dev-seed-done' : 'dev-seed-message'}
          className='type-body-md text-foreground'
        >
          {message}
        </Text>
      </View>
    </Screen>
  );
}

export default function SeedRoute() {
  return __DEV__ ? <Seed /> : <Redirect href='/' />;
}
