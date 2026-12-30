import { APP_NAME } from '@/lib/constants';
import clientEnv from '@/env/client';

export const BASE_URL = clientEnv.NEXT_PUBLIC_BASE_URL;

export const SITE_NAME = APP_NAME;

export const SITE_TAGLINE = 'The open source macro tracker';

export function absoluteUrl(pathname: string): string {
  return new URL(pathname, BASE_URL).toString();
}
