function isHttpStatus(value: unknown): value is number {
  return typeof value === 'number' && value >= 100 && value <= 599;
}

/**
 * The HTTP status of a failed model call, or null when the failure has none.
 *
 * The status can arrive in several places, depending on the adapter:
 * - `statusCode`, a number, on an `@openrouter/sdk` error.
 * - `status`, a number, on an OpenAI SDK `APIError`.
 * - `rawEvent.code`, a number, when `@tanstack/ai` rebuilds the error from a
 *   `RUN_ERROR` event that carries the provider's error body.
 * - `code`, a three-digit string, on the same rebuilt error.
 */
export function httpStatusOf(cause: unknown): number | null {
  if (!(cause instanceof Error)) return null;

  const { statusCode, status, rawEvent, code } = cause as {
    statusCode?: unknown;
    status?: unknown;
    rawEvent?: { code?: unknown } | null;
    code?: unknown;
  };
  if (isHttpStatus(statusCode)) return statusCode;
  if (isHttpStatus(status)) return status;
  if (isHttpStatus(rawEvent?.code)) return rawEvent.code;
  if (typeof code === 'string' && /^\d{3}$/.test(code)) return Number(code);
  return null;
}
