import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Button, Icon, Logo, T, TurfBackground, type IconName } from '@/components';
import { colors, radii, sizes, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';

const ICONS: IconName[] = ['compass', 'users', 'repeat'];

export default function Welcome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <TurfBackground />
      <View style={[styles.content, { paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.xxl }]}>
        <Logo />
        <View style={{ gap: 22 }}>
          <T v="hero">
            {tr.auth.welcomeTitleA} <T v="hero" color={colors.accent}>{tr.auth.welcomeTitleB}</T>
          </T>
          {tr.auth.welcomePoints.map((p, i) => (
            <View key={p} style={styles.point}>
              <View style={styles.pointIcon}><Icon name={ICONS[i]} size={20} color={colors.accent} /></View>
              <T v="bodySemi" style={{ fontSize: 16, flex: 1 }}>{p}</T>
            </View>
          ))}
        </View>
        <View style={{ gap: 14 }}>
          <Button label={tr.auth.continueWithPhone} onPress={() => router.push('/phone')} />
          <T v="muted" style={{ textAlign: 'center' }}>
            {tr.auth.haveAccount}{' '}
            <T v="bodyBold" color={colors.accent} onPress={() => router.push('/phone')} accessibilityRole="link">{tr.auth.signIn}</T>
          </T>
        </View>
      </View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  content: { flex: 1, paddingHorizontal: sizes.authPad, justifyContent: 'space-between' },
  point: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  pointIcon: { width: 42, height: 42, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
}));
