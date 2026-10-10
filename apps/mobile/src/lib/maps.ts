import { Platform } from 'react-native';
import Constants from 'expo-constants';

/**
 * Google Maps on Android crashes the app without an API key (GOOGLE_MAPS_ANDROID_KEY in
 * app.config.ts). Until one is set, map screens fall back to their list / text variants.
 */
export const mapsAvailable = Platform.OS !== 'android' || !!Constants.expoConfig?.android?.config?.googleMaps?.apiKey;
