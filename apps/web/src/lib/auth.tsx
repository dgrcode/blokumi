import { expo } from '@better-auth/expo';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { admin } from 'better-auth/plugins';
import { userPlanSchema } from '@workspace/shared/schemas/user-plan';
import { userRoleSchema } from '@workspace/shared/schemas/user-role';
import { APP_URL_SCHEMES } from '@/lib/constants';
import { sendEmail } from '@/lib/email';
import { nanoid } from '@/lib/utils';
import { ResetPassword, VerifyEmail } from '@/components/emails';
import { db } from '@/db';
import * as schema from '@/db/schemas';
import env, { isBuildPhase } from '@/env';

if (!process.env.IS_SERVER) {
  import('server-only');
}

const authSecret = isBuildPhase
  ? 'build-time-placeholder-secret-for-ssg-only'
  : env.BETTER_AUTH_SECRET;

export const auth = betterAuth({
  secret: authSecret,
  baseURL: env.NEXT_PUBLIC_BASE_URL,
  trustedOrigins: [
    `${APP_URL_SCHEMES[env.RUNTIME_ENV]}://`,
    env.NEXT_PUBLIC_BASE_URL,
    env.RUNTIME_ENV === 'development' ? 'http://localhost:3000' : undefined,
  ].filter(Boolean) as string[],
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema,
    usePlural: true,
  }),
  emailAndPassword: {
    requireEmailVerification: true,
    enabled: true,
    revokeSessionsOnPasswordReset: true,
    sendResetPassword: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: 'Reset your password',
        component: <ResetPassword resetPasswordUrl={url} />,
      });
    },
  },
  socialProviders: {
    google: {
      clientId: env.GOOGLE_CLIENT_ID,
      clientSecret: env.GOOGLE_CLIENT_SECRET,
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendEmail({
        to: user.email,
        subject: 'Verify your email address',
        component: <VerifyEmail verificationUrl={url} />,
      });
    },
  },
  user: {
    deleteUser: { enabled: true },
    additionalFields: {
      role: {
        type: userRoleSchema.options,
        required: true,
        defaultValue: 'user',
        input: false,
      },
      plan: {
        type: userPlanSchema.options,
        required: true,
        defaultValue: 'free',
        input: false,
      },
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 7, // 7 days
    updateAge: 60 * 60 * 24, // extend session on access after 1 day
    cookieCache: {
      enabled: true,
      maxAge: 5 * 60, // 5 minutes
    },
  },
  plugins: [admin(), expo()],
  databaseHooks: {
    user: {
      create: {
        before: async user => ({
          data: {
            ...user,
            id: nanoid(),
          },
        }),
      },
    },
    session: {
      create: {
        before: async session => ({
          data: {
            ...session,
            id: nanoid(),
          },
        }),
      },
    },
    account: {
      create: {
        before: async account => ({
          data: {
            ...account,
            id: nanoid(),
          },
        }),
      },
    },
    verification: {
      create: {
        before: async verification => ({
          data: {
            ...verification,
            id: nanoid(),
          },
        }),
      },
    },
  },
});
