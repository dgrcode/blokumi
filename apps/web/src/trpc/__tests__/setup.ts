// Modules validate process.env at import time, and vitest does not read .env
// files on its own, so this has to land before any test file's module graph.
import 'dotenv/config';
