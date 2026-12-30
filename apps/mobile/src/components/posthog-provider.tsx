import { useEffect } from 'react';
import { useSegments } from 'expo-router';
import { PostHogProvider as PHProvider } from 'posthog-react-native';
import { posthog } from '@/lib/posthog';
import { useTabPage } from '@/features/tab-pager/page-store';

export function PostHogProvider({ children }: { children: React.ReactNode }) {
  return (
    <PHProvider
      client={posthog}
      autocapture={false} // Disable autocapture as it's not fully supported on native yet
    >
      <PostHogScreenTracker />
      {children}
    </PHProvider>
  );
}

/**
 * Sends the pattern of each route that opens, for example `/entry/[id]`. The
 * route `/` holds the tab pager, so its page is sent, for example `/home`.
 */
function PostHogScreenTracker() {
  const segments: string[] = useSegments();
  const page = useTabPage(state => state.page);
  const path = segments.filter(part => !part.startsWith('(')).join('/');
  const screen = `/${path || page}`;

  useEffect(() => {
    void posthog.screen(screen);
  }, [screen]);

  return null;
}
