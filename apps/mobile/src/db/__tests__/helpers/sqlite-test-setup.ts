/** Loads sql.js before the tests of each file, for `createSqliteTestDb`. */
import { loadSqlJs } from './sqlite-test-db';

beforeAll(loadSqlJs);
