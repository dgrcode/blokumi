# tools

Standalone scripts, data pipelines and prototyping work — distinct from `bin/`,
which holds operational shell scripts (deploy, prod shells).

- One subfolder per use case: `tools/import-users/`, `tools/scrape-x/`.
- Multi-step pipelines use numbered files: `01-fetch.ts`, `02-analyze.ts`,
  `03-write-to-db.ts`.
- Intermediate data goes in `tools/<name>/data/`, which is gitignored. Check in
  only human-curated output.
- Run with `pnpm tsx --env-file tools/.env tools/<name>/<script>.ts`.
- Secrets go in `tools/.env` (gitignored). Template in `.env.example`.
- Scripts that write to the database import from `packages/shared` rather than
  reaching into `apps/web`.
