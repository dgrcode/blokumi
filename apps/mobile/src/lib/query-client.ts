import { QueryClient } from '@tanstack/react-query';
import { addDatabaseChangeListener } from 'expo-sqlite';
import { invalidateLocalDataOnWrite } from '@/lib/invalidate-on-write';

/**
 * The app's single query client. It lives outside `app/_layout.tsx`: a Fast
 * Refresh that runs the layout module again must not replace the client under
 * screens that are already mounted.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 60 * 24 * 7,
      gcTime: 1000 * 60 * 60 * 24 * 7,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
    },
  },
});

invalidateLocalDataOnWrite(queryClient, addDatabaseChangeListener);
