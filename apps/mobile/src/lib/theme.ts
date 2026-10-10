import { Appearance } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/** Ayarlar → Görünüm. The OS override does the work: useColorScheme(), alerts and keyboards all follow it. */
export const THEME_PREFS = ['dark', 'light', 'system'] as const;
export type ThemePref = (typeof THEME_PREFS)[number];
const KEY = 'themePref';
let current: ThemePref = 'system';

export const themePref = () => current;

function apply(p: ThemePref) {
  current = p;
  Appearance.setColorScheme(p === 'system' ? 'unspecified' : p);
}

export function setThemePref(p: ThemePref) {
  apply(p);
  SecureStore.setItemAsync(KEY, p).catch(() => {});
}

/** Started at launch; the splash stays up until it settles so the first frame has the right scheme. */
export const themeLoaded: Promise<void> = SecureStore.getItemAsync(KEY)
  .then((v) => { if (THEME_PREFS.includes(v as ThemePref)) apply(v as ThemePref); })
  .catch(() => {});
