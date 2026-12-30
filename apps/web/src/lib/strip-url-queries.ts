/**
 * Returns the properties with the query and the hash removed from each value
 * that is an http URL. Other values stay the same.
 */
export function stripUrlQueries<T extends Record<string, unknown>>(
  properties: T
): T {
  return Object.fromEntries(
    Object.entries(properties).map(([key, value]) => [
      key,
      typeof value === 'string' && /^https?:\/\//.test(value)
        ? value.replace(/[?#].*$/, '')
        : value,
    ])
  ) as T;
}
