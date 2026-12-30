import type { TRPCError } from '@trpc/server';
import type { ParseFailure } from './parse';

/** The tRPC error for a failed parse. The device shows `message` to the user. */
interface ParseFailureError {
  code: TRPCError['code'];
  message: string;
}

/**
 * Tells the user why a parse failed and what to do next.
 *
 * The message names the cause only when the provider status identifies it. It
 * never includes the provider's own text, which can hold account details.
 */
export function parseFailureError(failure: ParseFailure): ParseFailureError {
  if (failure.status === 'invalid') {
    return {
      code: 'UNPROCESSABLE_CONTENT',
      message: 'The agent could not read that. Add more detail and try again.',
    };
  }

  const status = failure.httpStatus;

  if (status === 402) {
    return {
      code: 'PAYMENT_REQUIRED',
      message: 'The model account needs credit or a payment method.',
    };
  }
  if (status === 401 || status === 403) {
    return {
      code: 'PRECONDITION_FAILED',
      message: 'The model refused the key.',
    };
  }
  if (status === 429) {
    return {
      code: 'TOO_MANY_REQUESTS',
      message:
        'The model key reached its usage limit. Wait a minute and try again.',
    };
  }
  if (status === 408 || (status !== null && status >= 500)) {
    return {
      code: 'SERVICE_UNAVAILABLE',
      message: 'The model is busy. Wait a minute and try again.',
    };
  }
  return {
    code: 'BAD_GATEWAY',
    message: 'The agent could not answer. Try again.',
  };
}
