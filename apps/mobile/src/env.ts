import { z } from 'zod';

/** An optional variable. An empty or whitespace-only value becomes `undefined`. */
const optionalString = z
  .string()
  .trim()
  .optional()
  .transform(value => value || undefined);

export default z
  .object({
    EXPO_PUBLIC_POSTHOG_KEY: optionalString,
    EXPO_PUBLIC_BACKEND_URL: optionalString,
    EXPO_PUBLIC_POSTHOG_API_HOST: optionalString,
    /** `true` sends third-party calls to the mock route of the backend. */
    EXPO_PUBLIC_MOCK_SERVICES: z
      .string()
      .optional()
      .transform(value => value === 'true'),
  })
  .parse({
    EXPO_PUBLIC_POSTHOG_KEY: process.env.EXPO_PUBLIC_POSTHOG_KEY,
    EXPO_PUBLIC_BACKEND_URL: process.env.EXPO_PUBLIC_BACKEND_URL,
    EXPO_PUBLIC_POSTHOG_API_HOST: process.env.EXPO_PUBLIC_POSTHOG_API_HOST,
    EXPO_PUBLIC_MOCK_SERVICES: process.env.EXPO_PUBLIC_MOCK_SERVICES,
  });
