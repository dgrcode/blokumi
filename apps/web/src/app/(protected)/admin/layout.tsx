'use client';

import { useSession } from '@/lib/auth-client';
import { NOT_AUTHORIZED } from '@/lib/errors';

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session } = useSession();

  if (session && session.user.role !== 'admin') {
    throw NOT_AUTHORIZED;
  }

  return <>{children}</>;
}
