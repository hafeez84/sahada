import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { Icon, type IconName } from './Icon';
import { T } from './T';

const TABS: { route: string; label: string; icon: IconName }[] = [
  { route: 'explore', label: tr.tabs.explore, icon: 'compass' },
  { route: 'matches', label: tr.tabs.matches, icon: 'calendar' },
  { route: 'crews', label: tr.tabs.crews, icon: 'users' },
  { route: 'profile', label: tr.tabs.profile, icon: 'user' },
];

type Props = { state: { index: number; routes: { name: string; key: string }[] }; navigation: { navigate: (name: string) => void } };

/** Custom tab bar: 4 tabs + centre "create match" button. Hidden routes (e.g. map) keep Keşfet active. */
export function TabBar({ state, navigation }: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const current = state.routes[state.index]?.name;
  const activeRoute = current === 'map' ? 'explore' : current;

  const item = (t: (typeof TABS)[number]) => {
    const on = activeRoute === t.route;
    const c = on ? colors.accent : colors.textMuted;
    return (
      <Pressable key={t.route} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: on }} onPress={() => navigation.navigate(t.route)} style={styles.item}>
        <Icon name={t.icon} size={22} color={c} />
        <T v="tab" color={c}>{t.label}</T>
      </Pressable>
    );
  };

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, space.md) }]}>
      {item(TABS[0])}
      {item(TABS[1])}
      <View style={styles.item}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr.tabs.create} onPress={() => router.push('/create')} style={({ pressed }) => [styles.plus, pressed && { opacity: 0.85 }]}>
          <Icon name="plus" size={24} color={colors.onAccent} strokeWidth={2.5} />
        </Pressable>
      </View>
      {item(TABS[2])}
      {item(TABS[3])}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.tabBar, borderTopWidth: 1, borderTopColor: colors.divider, paddingTop: space.sm, paddingHorizontal: space.md },
  item: { flex: 1, alignItems: 'center', gap: 4, minHeight: 44, justifyContent: 'center' },
  plus: { width: 52, height: 52, borderRadius: 26, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
}));
