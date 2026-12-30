import * as Application from 'expo-application';
import Constants from 'expo-constants';
import env from '@/env';

type RuntimeEnv = 'development' | 'production';

// Update these together with VARIANT_CONFIG in app.config.ts.
const APP_ID_TO_RUNTIME_ENV = {
  'com.dgrcode.blokumi.dev': 'development',
  'com.dgrcode.blokumi': 'production',
} as const satisfies Record<string, RuntimeEnv>;

/**
 * Backend per environment. Hardcoded rather than read from the environment on
 * purpose: a release build must not be able to point at the wrong backend
 * because an `.env` file was mis-set at build time. Development is the only
 * environment that resolves its URL at runtime.
 */
const EXPECTED_BACKEND_URL = {
  development: null,
  production: 'https://blokumi.com',
} as const satisfies Record<RuntimeEnv, string | null>;

const nativeAppId = Application.applicationId ?? '';
const isDevRuntime = typeof __DEV__ !== 'undefined' && __DEV__;

function resolveNativeRuntimeEnv(appId: string): RuntimeEnv {
  const runtimeEnv =
    APP_ID_TO_RUNTIME_ENV[appId as keyof typeof APP_ID_TO_RUNTIME_ENV];
  if (runtimeEnv) return runtimeEnv;

  if (isDevRuntime) return 'development';

  throw new Error(`Unknown app id: ${appId}`);
}

export const nativeRuntimeEnv = resolveNativeRuntimeEnv(nativeAppId);

/**
 * The deep link URL scheme of the installed app, read from the native manifest
 * so it always matches the scheme that the OS registered. Each variant has its
 * own scheme — see APP_URL_SCHEMES in @workspace/shared/constants.
 */
export const appUrlScheme = resolveAppUrlScheme();

function resolveAppUrlScheme(): string {
  const scheme = Constants.expoConfig?.scheme;
  const resolved = Array.isArray(scheme) ? scheme[0] : scheme;
  if (!resolved) throw new Error('App URL scheme not found');

  return resolved;
}

/** The machine running the Metro bundler, so a device hits the local backend. */
function getDevelopmentBackendUrl(): string | null {
  const debuggerHost = Constants.expoConfig?.hostUri?.split(':')[0];
  return debuggerHost ? `http://${debuggerHost}:3000` : null;
}

export function getBackendBaseUrl(): string {
  const expectedBackendUrl = EXPECTED_BACKEND_URL[nativeRuntimeEnv];
  if (expectedBackendUrl) {
    return expectedBackendUrl;
  }

  if (env.EXPO_PUBLIC_BACKEND_URL) {
    return env.EXPO_PUBLIC_BACKEND_URL;
  }

  if (isDevRuntime) {
    const developmentBackendUrl = getDevelopmentBackendUrl();
    if (developmentBackendUrl) return developmentBackendUrl;
  }

  throw new Error('API URL not found');
}

/**
 * Namespaces persisted keys per environment so a development build cannot read
 * or clobber production data on the same device.
 *
 * The result holds only letters, digits, `.`, `-` and `_`, because
 * `expo-secure-store` rejects anything else. One helper serves every backing
 * store so that no caller has to know which stores are fussy.
 */
export function environmentStorageKey(key: string): string {
  const safeKey = key.replace(/[^A-Za-z0-9._-]/g, '.');
  if (nativeRuntimeEnv === 'production') return `blokumi.${safeKey}`;

  return `blokumi.${nativeRuntimeEnv}.${safeKey}`;
}

export const sqliteDatabaseName =
  nativeRuntimeEnv === 'production'
    ? 'blokumi.db'
    : `blokumi.${nativeRuntimeEnv}.db`;
