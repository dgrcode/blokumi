import { z } from 'zod';

const env = {
  NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL,
  NEXT_PUBLIC_POSTHOG_KEY: process.env.NEXT_PUBLIC_POSTHOG_KEY,
};

export default z
  .object({
    NEXT_PUBLIC_BASE_URL: z.string(),
    NEXT_PUBLIC_POSTHOG_KEY: z.string(),
  })
  .parse(env);
