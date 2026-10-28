import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { colors, sizes, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { AngledBox } from './Angled';
import { Icon, type IconName } from './Icon';
import { Ball } from './GoalLoader';
import { T } from './T';

export type TabItem = { route: string; label: string; icon: IconName };
const TABS: TabItem[] = [
  { route: 'explore', label: tr.tabs.explore, icon: 'compass' },
  { route: 'matches', label: tr.tabs.matches, icon: 'calendar' },
  { route: 'favorites', label: tr.tabs.favorites, icon: 'heart' },
  { route: 'profile', label: tr.tabs.profile, icon: 'user' },
];
const MARKER = 12;

type Props = {
  state: { index: number; routes: { name: string; key: string }[] };
  navigation: { navigate: (name: string) => void };
  /** Owner mode passes its own tabs (2 since 10n) and centre action with an icon; the player set is the default. */
  tabs?: TabItem[];
  center?: { label: string; onPress: () => void; icon?: IconName };
};

/**
 * Floating angled tab bar (design/fifa Explore): tabs either side of a raised football in the centre ("create match"). A small ball hops to
 * the active tab. Hidden routes (e.g. map) keep Keşfet active. Content scrolls under it, so tab
 * screens reserve sizes.tabBar at the bottom (see tabBarBottom).
 */
export function TabBar({ state, navigation, tabs = TABS, center }: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const current = state.routes[state.index]?.name;
  const activeRoute = current === 'map' ? 'explore' : current;

  // Centre x of each tab, measured on layout; the marker ball travels between them.
  const [centers, setCenters] = useState<Record<string, number>>({});
  const x = useRef(new Animated.Value(-100)).current;
  const hop = useRef(new Animated.Value(0)).current;
  const placed = useRef(false);

  useEffect(() => {
    const target = centers[activeRoute ?? ''];
    if (target == null) return;
    if (!placed.current) { x.setValue(target - MARKER / 2); placed.current = true; return; }
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) { x.setValue(target - MARKER / 2); return; }
      Animated.parallel([
        Animated.spring(x, { toValue: target - MARKER / 2, useNativeDriver: true, speed: 14, bounciness: 6 }),
        Animated.sequence([
          Animated.timing(hop, { toValue: -14, duration: 170, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(hop, { toValue: 0, duration: 330, easing: Easing.bounce, useNativeDriver: true }),
        ]),
      ]).start();
    });
  }, [activeRoute, centers, x, hop]);

  const item = (t: TabItem) => {
    const on = activeRoute === t.route;
    const c = on ? colors.navOn : colors.textMuted;
    return (
      <Pressable key={t.route} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: on }}
        onPress={() => navigation.navigate(t.route)} style={styles.item}
        onLayout={(e) => { const { x: lx, width } = e.nativeEvent.layout; setCenters((c0) => ({ ...c0, [t.route]: lx + width / 2 })); }}>
        <Icon name={t.icon} size={22} color={c} />
        <T v="tab" color={c}>{t.label}</T>
      </Pressable>
    );
  };

  return (
    <View style={[styles.float, { bottom: tabBarBottom(insets.bottom) }]}>
    <AngledBox cut="tab" fill={colors.nav} stroke={colors.line} style={styles.bar}>
      <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={[styles.marker, { transform: [{ translateX: x }, { translateY: hop }] }]}>
        <Ball size={MARKER} />
      </Animated.View>
      {tabs.slice(0, Math.ceil(tabs.length / 2)).map(item)}
      <View style={styles.item}>
        <Pressable accessibilityRole="button" accessibilityLabel={center?.label ?? tr.tabs.create} onPress={center?.onPress ?? (() => router.push('/create'))}
          style={({ pressed }) => [styles.create, pressed && { transform: [{ scale: 0.94 }] }]}>
          {center?.icon ? <Icon name={center.icon} size={28} color={colors.onAccent} strokeWidth={2.4} /> : <Ball size={44} />}
        </Pressable>
      </View>
      {tabs.slice(Math.ceil(tabs.length / 2)).map(item)}
    </AngledBox>
    </View>
  );
}

/** Gap between the screen bottom and the floating bar: tucked into the home-indicator area. */
export const tabBarBottom = (safeBottom: number) => Math.max(safeBottom - space.sm, space.md);

const styles = themed(() => StyleSheet.create({
  float: { position: 'absolute', left: space.md, right: space.md },
  bar: { height: sizes.tabBar, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm },
  item: { flex: 1, alignItems: 'center', gap: 4, minHeight: 44, justifyContent: 'center' },
  // Raised above the bar, ringed in the ground colour so it reads as cut out of it.
  create: { width: 58, height: 58, marginTop: -20, borderRadius: 29, borderWidth: 3, borderColor: colors.accentFill, backgroundColor: colors.chalkWhite, alignItems: 'center', justifyContent: 'center',
    shadowColor: colors.accentFill, shadowOpacity: 0.45, shadowRadius: 8, shadowOffset: { width: 0, height: 6 }, elevation: 8 },
  marker: { position: 'absolute', top: -6, left: 0 },
}));
