import * as SecureStore from 'expo-secure-store';

/** The "Nasıl çalışır" carousel shows once, on the first signed-out launch. */
const KEY = 'introSeen';
export const introSeen = () => SecureStore.getItemAsync(KEY).then((v) => v === '1').catch(() => true);
export const markIntroSeen = () => SecureStore.setItemAsync(KEY, '1').catch(() => {});
