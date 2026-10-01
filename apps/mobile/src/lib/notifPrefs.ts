import { useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';

// Device-local for now: push isn't wired yet (see BUILD_PLAN Phase 5). When the notify edge
// function lands these move to the devices row so the server can respect them.
export interface NotifPrefs {
  reminders: boolean;
  nearby: boolean;
}
const KEY = 'notif-prefs';
const DEFAULTS: NotifPrefs = { reminders: true, nearby: true };

export function useNotifPrefs(): [NotifPrefs, (next: Partial<NotifPrefs>) => void] {
  const [prefs, setPrefs] = useState<NotifPrefs>(DEFAULTS);
  useEffect(() => {
    SecureStore.getItemAsync(KEY).then((raw) => raw && setPrefs({ ...DEFAULTS, ...JSON.parse(raw) })).catch(() => {});
  }, []);
  const update = (next: Partial<NotifPrefs>) =>
    setPrefs((cur) => {
      const merged = { ...cur, ...next };
      SecureStore.setItemAsync(KEY, JSON.stringify(merged)).catch(() => {});
      return merged;
    });
  return [prefs, update];
}
