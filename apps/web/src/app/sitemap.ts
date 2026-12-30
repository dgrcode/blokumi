import type { MetadataRoute } from 'next';
import { PUBLIC_ROUTES } from '@/lib/routes';
import { BASE_URL } from '@/lib/site';

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();

  return PUBLIC_ROUTES.map(route => ({
    url: new URL(route.path, BASE_URL).toString(),
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
