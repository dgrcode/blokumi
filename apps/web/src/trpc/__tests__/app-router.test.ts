import { describe, expect, it } from 'vitest';
import { appRouter } from '@/trpc';

/**
 * Importing the router pulls in `server-only` and `next/headers` through
 * `@/trpc/server`. Both are aliased to stubs in vitest.config.mjs — if that
 * wiring breaks, this import throws and every other router test goes with it.
 */
describe('appRouter', () => {
  it('imports outside a Next.js runtime', () => {
    const { procedures } = (
      appRouter as unknown as { _def: { procedures: Record<string, unknown> } }
    )._def;

    expect(Object.keys(procedures).length).toBeGreaterThan(0);
  });
});
