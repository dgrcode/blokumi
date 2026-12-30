const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Throws unless `databaseUrl` points at a database on this machine. Scripts
 * that delete or create data call it first.
 */
export function assertLocalDatabase(databaseUrl: string) {
  const { hostname } = new URL(databaseUrl);
  if (!localHosts.has(hostname)) {
    throw new Error(
      `Refusing to change the database on "${hostname}". This script runs only against a local database.`
    );
  }
}
