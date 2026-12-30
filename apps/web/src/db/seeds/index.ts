import { eq } from 'drizzle-orm';
import { auth, auth as baseAuth } from '@/lib/auth';
import { db } from '@/db';
import { users } from '@/db/schemas';

const verifyEmail = async (user: { id: string }) => {
  process.stdout.write('\tverifying email\n');
  await db
    .update(users)
    .set({
      emailVerified: true,
    })
    .where(eq(users.id, user.id));
  process.stdout.write('\x1b[F\r\tverifying email ✔︎\n');
};

export default async function seed() {
  process.stdout.write('seeding database\n');
  process.stdout.write('\tcreating user: admin\n');
  const { user: admin } = await baseAuth.api.createUser({
    body: {
      email: 'admin@example.com',
      password: 'password',
      name: 'Admin',
      role: 'admin',
    },
  });
  process.stdout.write('\x1b[F\r\tcreating user: admin ✔︎\n');
  await verifyEmail(admin);

  process.stdout.write('\tcreating user: user\n');
  const { user } = await auth.api.createUser({
    body: {
      email: 'user@example.com',
      password: 'password',
      name: 'User',
      role: 'user',
    },
  });
  process.stdout.write('\x1b[F\r\tcreating user: user ✔︎\n');
  await verifyEmail(user);
  await db.update(users).set({ plan: 'pro' }).where(eq(users.id, user.id));
  process.stdout.write('seeding completed ✔︎\n\n');
}
