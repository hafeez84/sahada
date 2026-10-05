import type { ConfigContext, ExpoConfig } from 'expo/config';

// app.json holds the config. This only adds what comes from the build environment (EAS env
// vars / files), never from git: the Google Maps key and FCM file for Android.
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...(config as ExpoConfig),
  android: {
    ...config.android,
    ...(process.env.GOOGLE_SERVICES_JSON ? { googleServicesFile: process.env.GOOGLE_SERVICES_JSON } : {}),
    config: { ...config.android?.config, googleMaps: { apiKey: process.env.GOOGLE_MAPS_ANDROID_KEY } },
  },
});
