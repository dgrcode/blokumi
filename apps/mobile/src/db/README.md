# Local database

On-device SQLite, via `expo-sqlite` and drizzle. Migrations are checked in and applied on app start by `useSafeMigrations`.

After editing `schema.ts`, generate a named migration:

```bash
bin/mobile db:generate --name=add_notes_to_entries
```

After you change a migration `.sql` file, restart Metro with `--clear`. Babel inlines the `.sql` files into `migrations.js`, and Metro caches that file by its own content, so it keeps the old SQL.

Migrations are applied by `runSafeMigrations` rather than drizzle's own `useMigrations`, because SQLite ignores `PRAGMA foreign_keys` changes inside a transaction and generated migrations emit them. See `use-safe-migrations.ts`.
