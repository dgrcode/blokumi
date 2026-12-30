import { TRPCError } from '@trpc/server';
import { desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { userPlanSchema } from '@workspace/shared/schemas/user-plan';
import { db } from '@/db';
import { users } from '@/db/schemas/auth';
import { adminProcedure, router } from '../server';

export const adminRouter = router({
  /** All registered users, the newest first. */
  users: adminProcedure.query(() =>
    db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        emailVerified: users.emailVerified,
        role: users.role,
        plan: users.plan,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt))
  ),

  /** Sets the plan of one user. Fails with `NOT_FOUND` for an unknown id. */
  setUserPlan: adminProcedure
    .input(z.object({ userId: z.string(), plan: userPlanSchema }))
    .mutation(async ({ input }) => {
      const updated = await db
        .update(users)
        .set({ plan: input.plan })
        .where(eq(users.id, input.userId))
        .returning({ id: users.id });

      if (updated.length === 0) {
        throw new TRPCError({ code: 'NOT_FOUND', message: 'User not found' });
      }
    }),
});
