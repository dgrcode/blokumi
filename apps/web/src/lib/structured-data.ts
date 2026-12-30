import { absoluteUrl, BASE_URL, SITE_NAME } from '@/lib/site';

export function buildOrganizationSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': absoluteUrl('/#organization'),
    name: SITE_NAME,
    url: BASE_URL,
    logo: absoluteUrl('/assets/icon-512.png'),
  };
}

export function buildWebSiteSchema() {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': absoluteUrl('/#website'),
    name: SITE_NAME,
    url: BASE_URL,
    publisher: { '@id': absoluteUrl('/#organization') },
  };
}
