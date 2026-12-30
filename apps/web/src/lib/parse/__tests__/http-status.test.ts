import { describe, expect, it } from 'vitest';
import { httpStatusOf } from '../providers/http-status';

describe('httpStatusOf', () => {
  it('reads the status code of an OpenRouter SDK error', () => {
    const cause = Object.assign(new Error('Insufficient credits'), {
      statusCode: 402,
    });

    expect(httpStatusOf(cause)).toBe(402);
  });

  it('reads the code of the provider body attached to a rebuilt error', () => {
    const cause = Object.assign(new Error('Insufficient credits'), {
      rawEvent: { code: 402, message: 'Insufficient credits' },
    });

    expect(httpStatusOf(cause)).toBe(402);
  });

  it('reads the numeric status of an SDK error', () => {
    const cause = Object.assign(new Error('Service Unavailable'), {
      status: 503,
      code: 'overloaded',
    });

    expect(httpStatusOf(cause)).toBe(503);
  });

  it('reads a three-digit code on the error itself', () => {
    const cause = Object.assign(new Error('Too many requests'), {
      code: '429',
    });

    expect(httpStatusOf(cause)).toBe(429);
  });

  it('returns null when the failure carries no status', () => {
    expect(httpStatusOf(new Error('socket hang up'))).toBeNull();
    expect(
      httpStatusOf(Object.assign(new Error('bad'), { code: 'overloaded' }))
    ).toBeNull();
    expect(httpStatusOf('not an error')).toBeNull();
  });
});
