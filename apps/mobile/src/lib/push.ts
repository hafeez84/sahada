import { useEffect } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useRouter, type Href } from 'expo-router';
import { installId } from './device';
import { ID_FREE, NOTIFICATION_HREF, OWNER_NOTIFICATIONS } from './queries';
import { setAppMode } from './mode';
import { supabase } from './supabase';

// Banners also while the app is open (the server only pushes what the user wants, 0036).
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId;

/**
 * Sends this install's Expo push token to the server (set_push_token, 0036). Only when the user
 * already allowed notifications (asked on the Permissions screen) and the app has an EAS project.
 */
export async function registerPush() {
  if (!projectId || Platform.OS === 'web') return;
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') return;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  await supabase.rpc('set_push_token', { p_install_id: await installId(), p_token: token });
}

/** Before signing out: this phone stops getting the account's pushes. */
export async function clearPush() {
  await supabase.rpc('set_push_token', { p_install_id: await installId(), p_token: null });
}

/** Tapping a push opens the screen its in-app row links to — also when it started the app. */
export function usePushTaps() {
  const router = useRouter();
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const data = response?.notification.request.content.data as { type?: string; matchId?: string } | undefined;
    const hrefFor = NOTIFICATION_HREF[data?.type as keyof typeof NOTIFICATION_HREF];
    const href = hrefFor && (data?.matchId || ID_FREE.has(data?.type ?? '')) ? hrefFor(data?.matchId ?? '') : undefined;
    if (href && OWNER_NOTIFICATIONS.has(data?.type ?? '')) setAppMode('owner');
    if (href) router.push(href as Href);
  }, [response, router]);
}
