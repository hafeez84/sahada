import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { supabase } from './supabase';

const KEY = 'install-id';

/**
 * Links this install to the signed-in account (SPEC §9: device shared with a banned account).
 * A random id lives in the keychain (survives reinstalls on iOS); the server keeps only its hash.
 */
export async function registerDevice() {
  await supabase.rpc('register_device', { p_install_id: await installId(), p_platform: Platform.OS });
}

/** A stable random label for this install (not a secret), kept in the keychain. */
export async function installId() {
  let id = await SecureStore.getItemAsync(KEY).catch(() => null);
  if (!id) {
    id = Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
    await SecureStore.setItemAsync(KEY, id).catch(() => {});
  }
  return id;
}
