import { useSyncExternalStore } from 'react';
import * as SecureStore from 'expo-secure-store';
import { supabase } from './supabase';

/**
 * Player or owner ("İşletme modu", 10l). One app, two interfaces: verified pitch owners switch in
 * Kartım. The choice lives on the phone; the server checks ownership on every owner action.
 */
export type AppMode = 'player' | 'owner';
const KEY = 'appMode';
export const OWNER_HOME = '/(owner)/today';

let mode: AppMode = 'player';
const listeners = new Set<() => void>();

export function setAppMode(m: AppMode) {
  mode = m;
  listeners.forEach((l) => l());
  SecureStore.setItemAsync(KEY, m).catch(() => {});
}

export function useAppMode(): AppMode {
  return useSyncExternalStore((on) => { listeners.add(on); return () => listeners.delete(on); }, () => mode);
}

/**
 * Where a signed-in user lands. Owner mode needs a verified pitch; a verified owner who has never
 * played and never chose a mode starts as an owner.
 */
export async function startRoute(): Promise<'/explore' | typeof OWNER_HOME> {
  const stored = (await SecureStore.getItemAsync(KEY).catch(() => null)) as AppMode | null;
  if (stored === 'player') return '/explore';
  const { data: owned } = await supabase.from('pitch_owners').select('pitch_id').eq('status', 'verified').limit(1);
  let owner = !!owned?.length && stored === 'owner';
  if (owned?.length && !stored) {
    const { data: me } = await supabase.from('profiles').select('matches_played').single();
    owner = (me as { matches_played: number } | null)?.matches_played === 0;
  }
  mode = owner ? 'owner' : 'player';
  listeners.forEach((l) => l());
  return owner ? OWNER_HOME : '/explore';
}
