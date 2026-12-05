import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Expo CLI loads `.env` / `.env.local` into process.env before evaluating this file.
 * The only setting is OPEN_FOOD_FACTS_ENABLED: Cal has no API keys. Anything placed in
 * `extra` is embedded in the built APK and read through expo-constants
 * (see src/constants/env.ts).
 */
const env = (name: string): string => (process.env[name] ?? '').trim();

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Cal',
  slug: 'cal',
  version: '1.1.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'cal',
  userInterfaceStyle: 'automatic',
  backgroundColor: '#141017',
  android: {
    package: 'com.personal.cal',
    versionCode: 3,
    adaptiveIcon: {
      backgroundColor: '#141017',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: true,
    softwareKeyboardLayoutMode: 'resize',
    permissions: ['android.permission.CAMERA', 'android.permission.POST_NOTIFICATIONS'],
    blockedPermissions: ['android.permission.RECORD_AUDIO'],
  },
  plugins: [
    'expo-router',
    [
      'expo-splash-screen',
      {
        backgroundColor: '#141017',
        image: './assets/images/splash-icon.png',
        imageWidth: 96,
      },
    ],
    'expo-sqlite',
    [
      'expo-camera',
      {
        cameraPermission:
          'Cal usa la fotocamera per leggere codici a barre ed etichette nutrizionali.',
        recordAudioAndroid: false,
        barcodeScannerEnabled: true,
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Cal apre le tue foto solo quando scegli un\'immagine da leggere.',
        cameraPermission: 'Cal usa la fotocamera per leggere codici a barre ed etichette nutrizionali.',
        microphonePermission: false,
      },
    ],
    [
      'expo-notifications',
      {
        color: '#E9B949',
      },
    ],
    'expo-secure-store',
    'expo-localization',
    './plugins/with-short-object-paths',
    [
      'expo-build-properties',
      {
        android: {
          minSdkVersion: 26,
        },
      },
    ],
  ],
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
  extra: {
    foodData: {
      offEnabled: env('OPEN_FOOD_FACTS_ENABLED') !== 'false',
    },
  },
});
