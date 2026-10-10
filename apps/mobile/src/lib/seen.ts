import { useEffect, useState } from 'react';
import * as SecureStore from 'expo-secure-store';

/**
 * One-time moments per device (the confirmed stamp, the MVP reveal): true while `when` holds and the
 * key hasn't been marked yet. `mark()` stores it so the moment doesn't replay.
 */
export function useOnce(key: string, when: boolean) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (!when) return;
    SecureStore.getItemAsync(key).then((v) => setShow(v !== '1')).catch(() => {});
  }, [key, when]);
  const mark = () => { setShow(false); SecureStore.setItemAsync(key, '1').catch(() => {}); };
  return [show, mark] as const;
}
