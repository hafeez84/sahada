import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { AngledBox, Button, FutMini, Icon, Logo, T, NightBackdrop, type IconName } from '@/components';
import { colors, sizes, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';

const ICONS: IconName[] = ['compass', 'users', 'repeat'];

/** Hoş geldin (design/fifa Main): a fan of cards with yours in front, the promise, then phone sign-in. */
export default function Welcome() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.root}>
      <NightBackdrop />
      <View style={[styles.content, { paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.xl }]}>
        <Logo />
        <View style={styles.fan} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={[styles.side, { left: '6%', transform: [{ rotate: '-12deg' }] }]}><FutMini overall={68} pos="DF" initials="CD" name="Can D." scale={1.5} /></View>
          <View style={[styles.side, { right: '6%', transform: [{ rotate: '12deg' }] }]}><FutMini overall={76} pos="FV" initials="OT" name="Onur T." scale={1.5} /></View>
          <View style={styles.front}><FutMini overall={84} pos="OS" initials="SEN" name={tr.auth.newPlayer} scale={1.95} /></View>
        </View>
        <View style={{ gap: 16 }}>
          <T v="hero">
            {tr.auth.welcomeTitleA} <T v="hero" color={colors.accent}>{tr.auth.welcomeTitleB}</T>
          </T>
          {tr.auth.welcomePoints.map((p, i) => (
            <View key={p} style={styles.point}>
              <AngledBox cut="icon" fill={colors.panel} stroke={colors.line} style={styles.pointIcon}><Icon name={ICONS[i]} size={18} color={colors.accent} /></AngledBox>
              <T v="bodySemi" style={{ fontSize: 15, flex: 1 }}>{p}</T>
            </View>
          ))}
        </View>
        <View style={{ flexGrow: 1 }} />
        <View style={{ gap: 14 }}>
          <Button variant="gold" label={tr.auth.continueWithPhone} onPress={() => router.push('/phone')} />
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
  content: { flex: 1, paddingHorizontal: sizes.authPad, gap: space.lg },
  fan: { height: 230, marginTop: space.sm },
  side: { position: 'absolute', top: 34, width: 120 },
  front: { position: 'absolute', top: 0, left: '50%', marginLeft: -78, width: 156 },
  point: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  pointIcon: { width: 40, height: 36, alignItems: 'center', justifyContent: 'center' },
}));
