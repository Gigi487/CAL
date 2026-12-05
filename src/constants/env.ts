import Constants from 'expo-constants';

interface Extra {
  foodData?: { offEnabled?: boolean };
}

const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

/** Build-time configuration from `.env` (see .env.example). Cal needs no API keys. */
export const ENV = {
  offEnabled: extra.foodData?.offEnabled !== false,
} as const;

export const APP_USER_AGENT = 'Cal/1.1 (Android; personal nutrition diary)';
