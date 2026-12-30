'use client';

import type { inferRouterOutputs } from '@trpc/server';
import {
  userPlanSchema,
  userPlanValues,
} from '@workspace/shared/schemas/user-plan';
import type { AppRouter } from '@/trpc';
import { trpc } from '@/trpc/client';

type AdminUser = inferRouterOutputs<AppRouter>['admin']['users'][number];

function PlanSelect({ user }: { user: AdminUser }) {
  const utils = trpc.useUtils();
  const setUserPlan = trpc.admin.setUserPlan.useMutation({
    onSuccess: () => utils.admin.users.invalidate(),
  });

  return (
    <>
      <select
        aria-label={`Plan of ${user.email}`}
        className='bg-background rounded-md border px-2 py-1 disabled:opacity-50'
        value={setUserPlan.isPending ? setUserPlan.variables.plan : user.plan}
        disabled={setUserPlan.isPending}
        onChange={event =>
          setUserPlan.mutate({
            userId: user.id,
            plan: userPlanSchema.parse(event.target.value),
          })
        }
      >
        {userPlanValues.map(plan => (
          <option key={plan} value={plan}>
            {plan}
          </option>
        ))}
      </select>
      {setUserPlan.isError && (
        <p role='alert' className='text-destructive mt-1 text-xs'>
          Could not update the plan.
        </p>
      )}
    </>
  );
}

export function UsersTable({ users }: { users: AdminUser[] }) {
  return (
    <div className='overflow-x-auto rounded-md border'>
      <table className='w-full text-left text-sm'>
        <thead className='text-muted-foreground border-b'>
          <tr>
            <th className='px-4 py-2 font-medium'>Name</th>
            <th className='px-4 py-2 font-medium'>Email</th>
            <th className='px-4 py-2 font-medium'>Role</th>
            <th className='px-4 py-2 font-medium'>Joined</th>
            <th className='px-4 py-2 font-medium'>Plan</th>
          </tr>
        </thead>
        <tbody className='divide-y'>
          {users.map(user => (
            <tr key={user.id}>
              <td className='px-4 py-2'>{user.name}</td>
              <td className='px-4 py-2'>
                {user.email}
                {!user.emailVerified && (
                  <span className='text-muted-foreground'> (not verified)</span>
                )}
              </td>
              <td className='px-4 py-2'>{user.role}</td>
              <td className='px-4 py-2 whitespace-nowrap'>
                {new Date(user.createdAt).toLocaleDateString()}
              </td>
              <td className='px-4 py-2'>
                <PlanSelect user={user} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
