import PostHog from 'posthog-react-native';
import { useShareUsage } from '@/lib/privacy-choices';
import { nativeRuntimeEnv } from '@/lib/runtime';
import env from '@/env';

/** Set to `true` to send PostHog events from a development build. */
const POSTHOG_DEV_ENABLED = false;

const key = env.EXPO_PUBLIC_POSTHOG_KEY;

const captureEnabled =
  nativeRuntimeEnv !== 'development' || POSTHOG_DEV_ENABLED;

if (captureEnabled && !key) {
  console.error(
    `PostHog capture is enabled for ${nativeRuntimeEnv}, but EXPO_PUBLIC_POSTHOG_KEY is not set. No events are sent.`
  );
}

/**
 * The PostHog client. Its events have a random id of the installation, and
 * nothing links that id to an account. While the user does not share usage
 * statistics, it sends only error reports.
 */
export const posthog = new PostHog(key ?? 'placeholder', {
  host: env.EXPO_PUBLIC_POSTHOG_API_HOST,
  disabled: !captureEnabled || !key,
  personProfiles: 'never',
  disableRemoteFeatureFlags: true,
  disableSurveys: true,
  errorTracking: {
    // The setting "Enable exception autocapture" of the PostHog project must be
    // on too, because the SDK stops the capture when it is off.
    autocapture: { uncaughtExceptions: true, unhandledRejections: true },
  },
  before_send: event => {
    if (!event) return null;
    if (event.event !== '$exception' && !useShareUsage.get()) return null;
    // PostHog adds the URL that opened the app, and a sign-in link has a token.
    const { url: _url, ...properties } = event.properties ?? {};
    return { ...event, properties };
  },
});
