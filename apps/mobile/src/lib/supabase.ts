import { AppState, Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

// The Android emulator reaches the Mac's localhost (local Supabase) as 10.0.2.2.
const url = __DEV__ && Platform.OS === 'android'
  ? process.env.EXPO_PUBLIC_SUPABASE_URL?.replace('//127.0.0.1', '//10.0.2.2')
  : process.env.EXPO_PUBLIC_SUPABASE_URL;
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error(
    'EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY are missing. Copy .env.example to .env (see README).',
  );
}

// SecureStore stores at most 2048 bytes per key and a session (access + refresh token) can be
// larger, so values are split across numbered keys. Key 0 holds the chunk count.
const CHUNK = 1800;

const store = {
  getItem: async (key: string) => {
    const count = Number(await SecureStore.getItemAsync(key));
    if (!count) return null;
    const parts = await Promise.all(
      Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(`${key}.${i}`)),
    );
    return parts.some((p) => p == null) ? null : parts.join('');
  },
  setItem: async (key: string, value: string) => {
    await store.removeItem(key);
    const parts = value.match(new RegExp(`.{1,${CHUNK}}`, 'gs')) ?? [];
    await Promise.all(parts.map((p, i) => SecureStore.setItemAsync(`${key}.${i}`, p)));
    await SecureStore.setItemAsync(key, String(parts.length));
  },
  removeItem: async (key: string) => {
    const count = Number(await SecureStore.getItemAsync(key));
    await Promise.all(
      Array.from({ length: count || 0 }, (_, i) => SecureStore.deleteItemAsync(`${key}.${i}`)),
    );
    await SecureStore.deleteItemAsync(key);
  },
};

export const supabase: SupabaseClient = createClient(url, anonKey, {
  auth: {
    storage: store,
    persistSession: true,
    autoRefreshToken: true,
    // Sessions come from phone OTP, never from a redirect URL.
    detectSessionInUrl: false,
  },
});

// Refreshing only matters while the app is in front; in the background it just burns requests.
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});

/** Turkish mobile input ("5XX XXX XX XX") to the E.164 form Supabase expects. */
export const toE164 = (digits: string) => `90${digits.replace(/\D/g, '')}`;

/** Public URL of an avatar in the (public) avatars bucket. */
export const avatarUrl = (path: string) => `${url}/storage/v1/object/public/avatars/${path}`;
