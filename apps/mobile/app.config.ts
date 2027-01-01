import { ExpoConfig } from 'expo/config';
import { APP_NAME, APP_URL_SCHEMES } from '@workspace/shared/constants';

const appVersion = '1.0.1';
const bundleVersion = '1.0.1';

/**
 * One row per environment. Bundle identifiers must stay in step with
 * APP_ID_TO_RUNTIME_ENV in src/lib/runtime.ts, which maps the installed app
 * back to its environment at runtime.
 */
const VARIANT_CONFIG = {
  development: {
    name: `${APP_NAME} (Dev)`,
    icon: './assets/images/icon-dev.png',
    splashImage: './assets/images/splash-dev.png',
    adaptiveIconForeground: './assets/images/adaptive-dev.png',
    splashBackgroundColor: '#222222',
    bundleIdentifier: 'com.dgrcode.blokumi.dev',
    package: 'com.dgrcode.blokumi.dev',
    scheme: APP_URL_SCHEMES.development,
  },
  production: {
    name: APP_NAME,
    icon: './assets/images/icon.png',
    splashImage: './assets/images/splash-icon.png',
    adaptiveIconForeground: './assets/images/adaptive-icon.png',
    splashBackgroundColor: '#222222',
    bundleIdentifier: 'com.dgrcode.blokumi',
    package: 'com.dgrcode.blokumi',
    scheme: APP_URL_SCHEMES.production,
  },
} as const;

type RuntimeEnv = keyof typeof VARIANT_CONFIG;

const resolveRuntimeEnv = (): RuntimeEnv => {
  if (process.env.RUNTIME_ENV === 'production') return 'production';
  return 'development';
};

export default (): ExpoConfig => {
  const runtimeEnv = resolveRuntimeEnv();
  const variant = VARIANT_CONFIG[runtimeEnv];

  return {
    name: variant.name,
    slug: 'blokumi',
    version: appVersion,
    orientation: 'portrait',
    icon: variant.icon,
    scheme: variant.scheme,
    userInterfaceStyle: 'automatic',
    ios: {
      supportsTablet: true,
      bundleIdentifier: variant.bundleIdentifier,
    },
    android: {
      adaptiveIcon: {
        foregroundImage: variant.adaptiveIconForeground,
        monochromeImage: './assets/images/adaptive-monochrome.png',
        backgroundColor: '#222222',
      },
      package: variant.package,
    },
    plugins: [
      'expo-router',
      'expo-font',
      'expo-secure-store',
      [
        'expo-image-picker',
        {
          photosPermission: `${APP_NAME} reads the photo you choose to log the food in it.`,
          cameraPermission: `${APP_NAME} uses the camera to photograph your food and to read product barcodes.`,
          microphonePermission: false,
        },
      ],
      [
        'expo-camera',
        {
          cameraPermission: `${APP_NAME} uses the camera to photograph your food and to read product barcodes.`,
          microphonePermission: false,
          recordAudioAndroid: false,
        },
      ],
      'expo-sqlite',
      'expo-web-browser',
      [
        'expo-splash-screen',
        {
          image: variant.splashImage,
          backgroundColor: variant.splashBackgroundColor,
          resizeMode: 'contain',
          imageWidth: 200,
          enableFullScreenImage_legacy: true,
        },
      ],
    ],
    experiments: {
      typedRoutes: true,
    },
    runtimeVersion: {
      policy: 'appVersion',
    },
    updates: {
      url: 'https://u.expo.dev/f04095f6-4095-4c5b-8478-7ad4b938e125',
    },
    extra: {
      router: {},
      eas: {
        projectId: 'f04095f6-4095-4c5b-8478-7ad4b938e125',
      },
      bundleVersion,
    },
  };
};
