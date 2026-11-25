import type { ConfigContext, ExpoConfig } from 'expo/config';

/**
 * Expo CLI loads `.env` / `.env.local` into process.env before evaluating this file.
 * Non-public variables are copied into `extra`, which the app reads through
 * expo-constants (see src/constants/env.ts).
 *
 * Note: anything placed in `extra` is embedded in the built APK. For a personal
 * build that is acceptable; the safer option is to leave AI_API_KEY empty here and
 * paste the key in Profilo > Intelligenza artificiale, where it is kept in the
 * Android Keystore through expo-secure-store.
 */
const env = (name: string): string => (process.env[name] ?? '').trim();

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: 'Cal',
  slug: 'cal',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'cal',
  userInterfaceStyle: 'automatic',
  backgroundColor: '#141017',
  android: {
    package: 'com.personal.cal',
    versionCode: 1,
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
          'Cal usa la fotocamera per fotografare alimenti, etichette nutrizionali e codici a barre.',
        recordAudioAndroid: false,
        barcodeScannerEnabled: true,
      },
    ],
    [
      'expo-image-picker',
      {
        photosPermission: 'Cal apre le tue foto solo quando scegli un\'immagine da analizzare.',
        cameraPermission:
          'Cal usa la fotocamera per fotografare alimenti, etichette nutrizionali e codici a barre.',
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
    ai: {
      provider: env('AI_PROVIDER'),
      apiKey: env('AI_API_KEY'),
      model: env('AI_MODEL'),
    },
    ocr: {
      provider: env('OCR_PROVIDER'),
      googleVisionApiKey: env('GOOGLE_VISION_API_KEY'),
    },
    foodData: {
      usdaApiKey: env('USDA_API_KEY'),
      offEnabled: env('OPEN_FOOD_FACTS_ENABLED') !== 'false',
    },
  },
});
