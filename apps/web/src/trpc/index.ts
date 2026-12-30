import { adminRouter } from './routes/admin';
import { decisionsRouter } from './routes/decisions';
import { entriesRouter } from './routes/entries';
import { router } from './server';

export const appRouter = router({
  admin: adminRouter,
  decisions: decisionsRouter,
  entries: entriesRouter,
});

export type AppRouter = typeof appRouter;
