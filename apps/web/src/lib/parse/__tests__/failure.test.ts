import { describe, expect, it } from 'vitest';
import { parseFailureError } from '../failure';
import type { ParseFailure } from '../parse';

function providerError(
  httpStatus: number | null,
  issue = 'provider said no'
): ParseFailure {
  return {
    status: 'provider_error',
    httpStatus,
    issues: [issue],
    inputTokens: null,
    outputTokens: null,
    latencyMs: 10,
  };
}

describe('parseFailureError', () => {
  it('asks for more detail when the answer did not validate', () => {
    const error = parseFailureError({
      status: 'invalid',
      issues: ['entryProducts: Too small'],
      inputTokens: 10,
      outputTokens: 5,
      latencyMs: 10,
    });

    expect(error.code).toBe('UNPROCESSABLE_CONTENT');
    expect(error.message).toMatch(/more detail/);
  });

  it.each([401, 403])(
    'points to the key when the provider answers %i',
    status => {
      expect(parseFailureError(providerError(status)).message).toMatch(
        /refused the key/
      );
    }
  );

  it('does not blame the key for any other 400', () => {
    expect(parseFailureError(providerError(400)).code).toBe('BAD_GATEWAY');
  });

  it('asks for credit when the provider answers 402', () => {
    const error = parseFailureError(providerError(402));

    expect(error.code).toBe('PAYMENT_REQUIRED');
    expect(error.message).toMatch(/needs credit/);
  });

  it('says the key reached its limit when the provider answers 429', () => {
    expect(parseFailureError(providerError(429)).code).toBe(
      'TOO_MANY_REQUESTS'
    );
  });

  it.each([408, 500, 503, 504])('says the model is busy for %i', status => {
    const error = parseFailureError(providerError(status));

    expect(error.code).toBe('SERVICE_UNAVAILABLE');
    expect(error.message).toMatch(/busy/);
  });

  it('gives a general message when there is no status', () => {
    expect(parseFailureError(providerError(null)).code).toBe('BAD_GATEWAY');
  });

  it('never repeats the provider text to the user', () => {
    const error = parseFailureError(
      providerError(402, '402: credits of project 1234 are depleted')
    );

    expect(error.message).not.toContain('1234');
  });
});
