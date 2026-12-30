import type { MetadataRoute } from 'next';

/**
 * The path to open after a login, from the `from` query value. Returns `from`
 * only when it is a path on this site, and `/` for anything else, so that a
 * link cannot send the user to another site.
 */
export function safeRedirectPath(from: string | null): string {
  if (!from?.startsWith('/')) return '/';
  const base = 'https://app.invalid';
  const staysOnSite =
    URL.canParse(from, base) && new URL(from, base).origin === base;
  return staysOnSite ? from : '/';
}

type SitemapEntry = {
  path: string;
  changeFrequency: NonNullable<
    MetadataRoute.Sitemap[number]['changeFrequency']
  >;
  priority: number;
};

export const PUBLIC_ROUTES: SitemapEntry[] = [
  { path: '/', changeFrequency: 'weekly', priority: 1 },
  { path: '/privacy', changeFrequency: 'yearly', priority: 0.2 },
  { path: '/terms', changeFrequency: 'yearly', priority: 0.2 },
];
