import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LogoMark, PitchLinesBackground, T } from '@/components';
import { colors, fonts, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useAuthState } from '@/lib/auth';

export default function Splash() {
  const router = useRouter();
  const auth = useAuthState();

  // Hold the splash until the session is known, then send the user where they belong.
  // The minimum dwell stops the logo flashing past on a warm start.
  useEffect(() => {
    if (auth.status === 'loading') return;
    const target =
      auth.status === 'ready' ? '/explore' : auth.status === 'needsProfile' ? '/profile-setup' : '/welcome';
    const t = setTimeout(() => router.replace(target), 600);
    return () => clearTimeout(t);
  }, [auth.status, router]);

  return (
    <View style={styles.root}>
      <PitchLinesBackground />
      <Pressable accessibilityRole="button" accessibilityLabel={tr.common.continue} onPress={() => auth.status === 'signedOut' && router.replace('/welcome')} style={styles.center}>
        <LogoMark size={104} />
        <T style={styles.word}>{tr.brand.name}</T>
        <T v="muted" style={{ fontSize: 17 }}>{tr.brand.tagline}</T>
      </Pressable>
      <View style={styles.dots}>
        <View style={[styles.dot, { width: 22, backgroundColor: colors.accent }]} />
        <View style={styles.dot} />
        <View style={styles.dot} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.lg },
  word: { fontFamily: fonts.display, fontSize: 58, lineHeight: 60, letterSpacing: 4, color: colors.text },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6, paddingBottom: 56 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.borderStrong },
});
