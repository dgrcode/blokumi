'use client';

import { PageBody } from '@/components/PageBody';
import { PageHeader } from '@/components/PageHeader';
import { trpc } from '@/trpc/client';
import { UsersTable } from './UsersTable';

export default function AdminPage() {
  const users = trpc.admin.users.useQuery();

  return (
    <>
      <PageHeader>Users{users.data && ` (${users.data.length})`}</PageHeader>
      <PageBody>
        {users.isPending && <p>Loading…</p>}
        {users.isError && (
          <p className='text-destructive'>Could not load the users.</p>
        )}
        {users.data && <UsersTable users={users.data} />}
      </PageBody>
    </>
  );
}
