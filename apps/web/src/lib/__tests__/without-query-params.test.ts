import { DrizzleQueryError } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { withoutQueryParams } from '../without-query-params';

const queryError = () =>
  new DrizzleQueryError(
    'insert into x values ($1)',
    ['two eggs'],
    new Error('connection lost')
  );

describe('withoutQueryParams', () => {
  it('removes the parameters from the message and the stack', () => {
    const clean = withoutQueryParams(queryError()) as Error;

    expect(clean.message).toBe('Failed query: insert into x values ($1)');
    expect(clean.stack).toContain('insert into x');
    expect(clean.stack).not.toContain('two eggs');
    expect((clean.cause as Error).message).toBe('connection lost');
  });

  it('cleans a query error that is the cause of another error', () => {
    const clean = withoutQueryParams(
      new Error('page failed', { cause: queryError() })
    ) as Error;

    expect(clean.message).toBe('page failed');
    expect((clean.cause as Error).message).not.toContain('two eggs');
  });

  it('returns other errors as they are', () => {
    const error = new Error('other');
    expect(withoutQueryParams(error)).toBe(error);
  });
});
