import { useEffect } from 'react';
import { Keyboard, LogBox, useColorScheme, View } from 'react-native';
import NetInfo, { useNetInfo } from '@react-native-community/netinfo';
import { Stack, useRootNavigationState, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFonts } from 'expo-font';
import { keepPreviousData, onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as Sentry from '@sentry/react-native';
// Per-weight imports keep unused font files out of the bundle.
import { Barlow_400Regular } from '@expo-google-fonts/barlow/400Regular';
import { Barlow_500Medium } from '@expo-google-fonts/barlow/500Medium';
import { Barlow_600SemiBold } from '@expo-google-fonts/barlow/600SemiBold';
import { Barlow_700Bold } from '@expo-google-fonts/barlow/700Bold';
import { BarlowCondensed_600SemiBold } from '@expo-google-fonts/barlow-condensed/600SemiBold';
import { BarlowCondensed_700Bold } from '@expo-google-fonts/barlow-condensed/700Bold';
import { BarlowCondensed_800ExtraBold } from '@expo-google-fonts/barlow-condensed/800ExtraBold';
import { BarlowCondensed_800ExtraBold_Italic } from '@expo-google-fonts/barlow-condensed/800ExtraBold_Italic';
import { T } from '@/components';
import { colors, setScheme, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { maskPhones } from '@/lib/format';
import { useAuthState } from '@/lib/auth';
import { registerDevice } from '@/lib/device';
import { registerPush, usePushTaps } from '@/lib/push';
import { supabase } from '@/lib/supabase';
import { themeLoaded } from '@/lib/theme';

// Crash reports go to Sentry (EU), from release builds only. The DSN is public by design: it can
// only send events. No account, IP or phone number goes along (Sentry adds its own random install
// id); phone numbers inside messages are masked first. A breadcrumb that can't be serialized (a
// console log of a circular object) is dropped unchecked.
const scrub = (x: object) => {
  try {
    return JSON.parse(maskPhones(JSON.stringify(x)));
  } catch {
    return null;
  }
};
Sentry.init({
  dsn: 'https://10813f3d828290f3b778818ac338f022@o4512239020802048.ingest.de.sentry.io/4512239055798352',
  enabled: !__DEV__,
  beforeSend: scrub,
  beforeBreadcrumb: scrub,
});

SplashScreen.preventAutoHideAsync();
// Harmless dev notices whose banner covers the sticky bottom buttons: native-driver animations, and
// expo-router's useLinking resolving the initial URL before the root mounts (Android cold start).
LogBox.ignoreLogs([
  'Sending `onAnimatedValueUpdate` with no listeners registered.',
  "Can't perform a React state update on a component that hasn't mounted yet",
]);

const sheet = { presentation: 'transparentModal', animation: 'fade', contentStyle: { backgroundColor: 'transparent' } } as const;

// A query whose key changes (most screens key on my position, which is read again on every visit) keeps
// showing the previous data while it refetches, instead of flashing a loading screen that eats taps.
const queryClient = new QueryClient({ defaultOptions: { queries: { placeholderData: keepPreviousData } } });
// Offline, queries pause instead of failing, and refetch once the connection is back.
onlineManager.setEventListener((setOnline) => NetInfo.addEventListener((s) => setOnline(s.isConnected !== false)));

/** A thin strip under the status bar on every screen while there's no connection. */
function OfflineBanner() {
  const { isConnected } = useNetInfo();
  const insets = useSafeAreaInsets();
  if (isConnected !== false) return null;
  return (
    <View pointerEvents="none" accessibilityLiveRegion="polite"
      style={{ position: 'absolute', top: insets.top, left: 0, right: 0, paddingVertical: space.xs, alignItems: 'center', backgroundColor: colors.accent }}>
      <T v="smallBold" color={colors.onAccent}>{tr.common.offline}</T>
    </View>
  );
}

export default function RootLayout() {
  // Opt out of React Compiler memoization: setScheme() below is a deliberate render-time side effect.
  'use no memo';
  const [loaded, error] = useFonts({ Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, Barlow_700Bold, BarlowCondensed_600SemiBold, BarlowCondensed_700Bold, BarlowCondensed_800ExtraBold, BarlowCondensed_800ExtraBold_Italic });

  useEffect(() => {
    if (loaded || error) themeLoaded.then(() => SplashScreen.hideAsync());
  }, [loaded, error]);

  // Follow the system light/dark setting. The palette is swapped in place and the tree remounted
  // (key below) so module-level styles rebuild; navigation restarts at the splash on a switch.
  const system = useColorScheme() === 'light' ? 'light' : 'dark';
  setScheme(system);
  const auth = useAuthState();
  const segments = useSegments() as string[];
  const navReady = !!useRootNavigationState()?.key;
  const router = useRouter();

  // Links can open any screen directly; the splash (index) normally does this routing.
  useEffect(() => {
    if (!navReady || auth.status === 'loading') return;
    // Legal pages are linked from the sign-up screens and the intro runs before sign-in, so they open signed out.
    const inAuth = segments.length === 0 || segments[0] === '(auth)' || segments[0] === 'legal' || segments[0] === 'intro';
    // Signed-out only: "needsProfile" here goes stale once profile-setup inserts the row (no auth
    // event fires), so that case stays with the splash screen's routing.
    // The root's auth state can lag a fresh sign-in by a tick; trust the stored session before redirecting.
    if (auth.status === 'signedOut' && !inAuth) {
      supabase.auth.getSession().then(({ data }) => { if (!data.session) router.replace('/welcome'); });
    }
  }, [navReady, auth.status, segments, router]);

  // Once per launch with a finished profile (register_device needs one); the push token goes on
  // that device row.
  useEffect(() => {
    if (auth.status === 'ready') registerDevice().then(registerPush).catch(() => {});
  }, [auth.status]);
  usePushTaps();

  if (!loaded && !error) return null;

  return (
    <QueryClientProvider client={queryClient} key={system}>
      <SafeAreaProvider>
        <StatusBar style={system === 'light' ? 'dark' : 'light'} />
        {/* A tap nothing else takes (plain views, sheets, text) closes the keyboard, on every screen. */}
        <View style={{ flex: 1 }} onStartShouldSetResponder={() => Keyboard.isVisible()} onResponderRelease={() => Keyboard.dismiss()}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg }, animation: 'slide_from_right' }}>
          <Stack.Screen name="index" options={{ animation: 'none' }} />
          <Stack.Screen name="(auth)" />
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="(owner)" options={{ animation: 'fade' }} />
          <Stack.Screen name="filters" options={sheet} />
          <Stack.Screen name="match/[id]/cancel" options={sheet} />
          <Stack.Screen name="report/[userId]" options={sheet} />
          <Stack.Screen name="report-pitch/[pitchId]" options={sheet} />
          <Stack.Screen name="payment/success" options={{ animation: 'fade', gestureEnabled: false }} />
        </Stack>
        </View>
        <OfflineBanner />
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
