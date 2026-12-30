import { DrizzleQueryError } from 'drizzle-orm';

/**
 * Returns the error without the parameter values of a failed database query,
 * which can contain user data. It also cleans the causes of the error.
 */
export function withoutQueryParams(error: unknown): unknown {
  if (!(error instanceof Error)) return error;

  const cause = withoutQueryParams(error.cause);
  const isQueryError = error instanceof DrizzleQueryError;
  if (!isQueryError && cause === error.cause) return error;

  const message = isQueryError ? `Failed query: ${error.query}` : error.message;
  const clean = new Error(message, { cause });
  clean.name = error.name;
  clean.stack = error.stack?.replace(error.message, () => message);
  return clean;
}
