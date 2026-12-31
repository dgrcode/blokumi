export const APP_NAME = 'Blokumi';
export const APP_CONTACT_EMAIL = 'support@blokumi.com';
export const APP_NO_REPLY_EMAIL = 'no-reply@mail.blokumi.com';
/** The public source code of the app. */
export const APP_REPOSITORY_URL = 'https://github.com/dgrcode/blokumi';
export const APP_LEGAL_REGION = 'Portugal, EU';

/**
 * The deep link URL scheme of the mobile app, one per environment. The mobile
 * app reads its own scheme from the native manifest; these values fill that
 * manifest and tell the server which deep link origin to trust.
 */
export const APP_URL_SCHEMES = {
  development: 'blokumi-dev',
  production: 'blokumi',
} as const;
