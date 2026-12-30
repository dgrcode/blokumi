'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import posthog from 'posthog-js';
import { APP_NAME } from '@/lib/constants';
import { stripUrlQueries } from '@/lib/strip-url-queries';
import env from '@/env/client';

/**
 * Sends anonymous page views to PostHog. It stores nothing in the browser, and
 * no event contains the query of a URL.
 */
export function PostHogPageViews() {
  const pathname = usePathname();

  useEffect(() => {
    posthog.init(env.NEXT_PUBLIC_POSTHOG_KEY, {
      api_host: '/ingest',
      ui_host: 'https://us.posthog.com',
      cookieless_mode: 'always',
      person_profiles: 'never',
      autocapture: false,
      capture_pageview: false,
      capture_exceptions: false,
      disable_session_recording: true,
      advanced_disable_flags: true,
      before_send: event =>
        event && {
          ...event,
          properties: stripUrlQueries(event.properties),
          $set: undefined,
          $set_once: undefined,
        },
    });

    posthog.register({
      app: APP_NAME,
    });
  }, []);

  useEffect(() => {
    posthog.capture('$pageview');
  }, [pathname]);

  return null;
}
