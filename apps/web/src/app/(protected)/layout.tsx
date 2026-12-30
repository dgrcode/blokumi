'use client';

import { redirect, usePathname } from 'next/navigation';
import {
  SidebarInset,
  SidebarProvider,
} from '@workspace/ui/components/sidebar';
import { useSession } from '@/lib/auth-client';
import { useGlobalStore } from '@/lib/stores/global';
import { AppSidebar } from './AppSidebar';

export default function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { data: session, isPending } = useSession();
  const { isLoggingOut } = useGlobalStore();

  if (isPending && !session) {
    return null;
  }

  if (!session && !isLoggingOut) {
    throw redirect(`/login?from=${encodeURIComponent(pathname)}`);
  }

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>{children}</SidebarInset>
    </SidebarProvider>
  );
}
