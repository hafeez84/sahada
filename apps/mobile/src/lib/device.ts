import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { supabase } from './supabase';

const KEY = 'install-id';

/**
 * Links this install to the signed-in account (SPEC §9: device shared with a banned account).
 * A random id lives in the keychain (survives reinstalls on iOS); the server keeps only its hash.
 */
export async function registerDevice() {
  let id = await SecureStore.getItemAsync(KEY).catch(() => null);
  if (!id) {
    // Not a secret, just a stable random label for this install.
    id = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    await SecureStore.setItemAsync(KEY, id).catch(() => {});
  }
  await supabase.rpc('register_device', { p_install_id: id, p_platform: Platform.OS });
}
