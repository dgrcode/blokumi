import type { Metadata } from 'next';
import { NuqsAdapter } from 'nuqs/adapters/next/app';
import ErrorBoundary from './ErrorBoundary';
import '@workspace/ui/styles.css';
import './globals.css';
import { BASE_URL, SITE_NAME, SITE_TAGLINE } from '@/lib/site';
import {
  buildOrganizationSchema,
  buildWebSiteSchema,
} from '@/lib/structured-data';
import { JsonLd } from '@/components/JsonLd';
import { TrpcProvider } from '@/trpc/client';
import { PostHogPageViews } from './posthog-page-views';

export const metadata: Metadata = {
  metadataBase: new URL(BASE_URL),
  title: {
    default: `${SITE_NAME} - ${SITE_TAGLINE}`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_TAGLINE,
  icons: { apple: '/assets/apple-touch-icon.png' },
};

function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang='en'>
      <head>
        <JsonLd schema={[buildOrganizationSchema(), buildWebSiteSchema()]} />
      </head>
      <body className='flex min-h-svh flex-col'>
        <ErrorBoundary>
          <PostHogPageViews />
          <TrpcProvider>
            <NuqsAdapter>{children}</NuqsAdapter>
          </TrpcProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}

export default RootLayout;
