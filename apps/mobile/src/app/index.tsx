import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { LogoMark, PitchLinesBackground, T } from '@/components';
import { colors, fonts, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';

// Phase 2: route to (auth) or (tabs) based on the Supabase session.
export default function Splash() {
  const router = useRouter();
  useEffect(() => {
    const t = setTimeout(() => router.replace('/welcome'), 1400);
    return () => clearTimeout(t);
  }, [router]);

  return (
    <View style={styles.root}>
      <PitchLinesBackground />
      <Pressable accessibilityRole="button" accessibilityLabel={tr.common.continue} onPress={() => router.replace('/welcome')} style={styles.center}>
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
