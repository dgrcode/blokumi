import { useEffect, useState } from 'react';
import { expoClient } from '@better-auth/expo/client';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { inferAdditionalFields } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import { APP_NAME } from '@workspace/shared/constants';
import { userPlanSchema } from '@workspace/shared/schemas/user-plan';
import { userRoleSchema } from '@workspace/shared/schemas/user-role';
import { SESSION_STORAGE_KEY, SESSION_TTL_MS } from '@/lib/constants';
import { hybridStorage } from '@/lib/hybrid-storage';
import { appUrlScheme, getBackendBaseUrl } from '@/lib/runtime';

export const authClient = createAuthClient({
  baseURL: getBackendBaseUrl(),
  plugins: [
    expoClient({
      scheme: appUrlScheme,
      storagePrefix: APP_NAME,
      storage: hybridStorage,
    }),
    inferAdditionalFields({
      user: {
        role: {
          type: userRoleSchema.options,
          required: true,
          defaultValue: 'user',
          input: false,
        },
        plan: {
          type: userPlanSchema.options,
          required: true,
          defaultValue: 'free',
          input: false,
        },
      },
    }),
  ],
});

type LiveSession = ReturnType<typeof authClient.useSession>;
type SessionData = NonNullable<LiveSession['data']>;
/** The session copy in AsyncStorage. `expiresAt` limits how long a cold start can use it without the server. */
type CachedSession = { data: SessionData; expiresAt: number };

export const { signIn, signUp } = authClient;

/** The last cached session that any `useSession` read or wrote. `undefined` means none has read it yet. */
let lastCached: SessionData | null | undefined;

export async function signOut() {
  lastCached = null;
  await AsyncStorage.removeItem(SESSION_STORAGE_KEY);
  return authClient.signOut();
}

export function useSession() {
  // undefined = cache not yet read, null = no cached session
  const [cached, setCached] = useState<SessionData | null | undefined>(
    () => lastCached
  );
  // The expo client's ExpoFocusManager already refetches on app foreground.
  const live = authClient.useSession();
  const confirmedSignedOut = !live.data && !live.isPending && !live.error;

  if (live.data && cached !== live.data) setCached(live.data);
  else if (confirmedSignedOut && cached !== null) setCached(null);

  useEffect(() => {
    if (lastCached !== undefined) return;
    AsyncStorage.getItem(SESSION_STORAGE_KEY).then(raw => {
      let stored: SessionData | null = null;
      if (raw) {
        try {
          const parsed: CachedSession = JSON.parse(raw);
          if (parsed.expiresAt > Date.now()) stored = parsed.data;
        } catch {}
      }
      lastCached ??= stored;
      setCached(current => (current === undefined ? stored : current));
    });
  }, []);

  useEffect(() => {
    if (live.data) {
      lastCached = live.data;
      const next: CachedSession = {
        data: live.data,
        expiresAt: Date.now() + SESSION_TTL_MS,
      };
      AsyncStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(next));
    } else if (confirmedSignedOut) {
      lastCached = null;
      AsyncStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }, [live.data, confirmedSignedOut]);

  if (live.data) {
    return { data: live.data, isPending: false };
  }

  if (cached === undefined) {
    return { data: null, isPending: true };
  }

  if (live.isPending) {
    return cached
      ? { data: cached, isPending: false }
      : { data: null, isPending: true };
  }

  if (live.error && cached) {
    return { data: cached, isPending: false };
  }

  return { data: null, isPending: false };
}
