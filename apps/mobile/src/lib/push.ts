import { useEffect } from 'react';
import { Platform } from 'react-native';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { useRouter, type Href } from 'expo-router';
import type { QueryClient } from '@tanstack/react-query';
import { installId } from './device';
import { ID_FREE, NOTIFICATION_HREF, OWNER_NOTIFICATIONS } from './queries';
import { setAppMode } from './mode';
import { setOwnerPitchId } from './owner';
import { supabase } from './supabase';

// Banners also while the app is open (the server only pushes what the user wants, 0036).
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId;

/**
 * Sends this install's Expo push token to the server (set_push_token, 0036). Signing in to an
 * existing account skips the Permissions screen, so a phone that was never asked is asked here once.
 */
export async function registerPush() {
  if (!projectId || Platform.OS === 'web') return;
  let { status } = await Notifications.getPermissionsAsync();
  if (status === 'undetermined') ({ status } = await Notifications.requestPermissionsAsync());
  if (status !== 'granted') return;
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });
  await supabase.rpc('set_push_token', { p_install_id: await installId(), p_token: token });
}

/** Before signing out: this phone stops getting the account's pushes. */
export async function clearPush() {
  await supabase.rpc('set_push_token', { p_install_id: await installId(), p_token: null });
}

/**
 * Tapping a push opens the screen its in-app row links to — also when it started the app. Whatever
 * the push is about changed on the server, so every cached query refetches. The root layout sits
 * outside the QueryClientProvider, hence the client as an argument.
 */
export function usePushTaps(queryClient: QueryClient) {
  const router = useRouter();
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!response) return;
    const data = response.notification.request.content.data as { type?: string; matchId?: string; pitchId?: string } | undefined;
    queryClient.invalidateQueries();
    const hrefFor = NOTIFICATION_HREF[data?.type as keyof typeof NOTIFICATION_HREF];
    const href = hrefFor && (data?.matchId || ID_FREE.has(data?.type ?? '')) ? hrefFor(data?.matchId ?? '') : undefined;
    if (href && OWNER_NOTIFICATIONS.has(data?.type ?? '')) {
      setAppMode('owner');
      // An owner of several pitches lands on the pitch the push is about.
      if (data?.pitchId) setOwnerPitchId(data.pitchId);
    }
    if (href) router.push(href as Href);
  }, [response, router, queryClient]);
}
