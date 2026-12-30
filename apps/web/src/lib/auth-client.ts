import { inferAdditionalFields } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';
import { userRoleSchema } from '@workspace/shared/schemas/user-role';

export const authClient = createAuthClient({
  plugins: [
    inferAdditionalFields({
      user: {
        role: {
          type: userRoleSchema.options,
          required: true,
          defaultValue: 'user',
          input: false,
        },
      },
    }),
  ],
});

export const useSession = authClient.useSession;
