import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vitest/config';

const src = rel => fileURLToPath(new URL(rel, import.meta.url));

export default defineConfig({
  test: {
    environment: 'node',
    pool: 'forks',
    setupFiles: ['./src/trpc/__tests__/setup.ts'],
    // IS_SERVER prevents env/index.ts and lib/auth.tsx from dynamically
    // importing server-only (they guard with `if (!process.env.IS_SERVER)`).
    env: { IS_SERVER: 'true' },
  },
  resolve: {
    alias: {
      '@': src('./src'),
      // These modules throw/require Next.js internals. Replace with stubs so
      // we can import the tRPC router in a plain Node test environment.
      'server-only': src('./src/trpc/__tests__/__mocks__/server-only.ts'),
      'next/headers': src('./src/trpc/__tests__/__mocks__/next-headers.ts'),
    },
  },
});
