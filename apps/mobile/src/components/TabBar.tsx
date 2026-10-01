import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { useRouter } from 'expo-router';
import { colors, currentScheme, radii, sizes, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { Icon, type IconName } from './Icon';
import { Ball } from './GoalLoader';
import { T } from './T';

const TABS: { route: string; label: string; icon: IconName }[] = [
  { route: 'explore', label: tr.tabs.explore, icon: 'compass' },
  { route: 'matches', label: tr.tabs.matches, icon: 'calendar' },
  { route: 'favorites', label: tr.tabs.favorites, icon: 'heart' },
  { route: 'profile', label: tr.tabs.profile, icon: 'user' },
];
const MARKER = 12;

type Props = { state: { index: number; routes: { name: string; key: string }[] }; navigation: { navigate: (name: string) => void } };

/**
 * Floating glass tab bar: 4 tabs + a football in the centre ("create match"). A small ball hops to
 * the active tab. Hidden routes (e.g. map) keep Keşfet active. Content scrolls under it, so tab
 * screens reserve sizes.tabBar at the bottom (see tabBarBottom).
 */
export function TabBar({ state, navigation }: Props) {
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

  const item = (t: (typeof TABS)[number]) => {
    const on = activeRoute === t.route;
    const c = on ? colors.accent : colors.textMuted;
    return (
      <Pressable key={t.route} accessibilityRole="tab" accessibilityLabel={t.label} accessibilityState={{ selected: on }}
        onPress={() => navigation.navigate(t.route)} style={styles.item}
        onLayout={(e) => { const { x: lx, width } = e.nativeEvent.layout; setCenters((c0) => ({ ...c0, [t.route]: lx + width / 2 })); }}>
        <Icon name={t.icon} size={22} color={c} />
        <T v="tab" color={c}>{t.label}</T>
      </Pressable>
    );
  };

  const glass = isLiquidGlassAvailable();
  return (
    <View style={[styles.float, { bottom: tabBarBottom(insets.bottom) }]}>
    <GlassView glassEffectStyle="regular" colorScheme={currentScheme()} isInteractive tintColor={colors.tabBarTint}
      style={[styles.bar, !glass && { backgroundColor: colors.tabBarGlass }]}>
      <Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
        style={[styles.marker, { transform: [{ translateX: x }, { translateY: hop }] }]}>
        <Ball size={MARKER} />
      </Animated.View>
      {item(TABS[0])}
      {item(TABS[1])}
      <View style={styles.item}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr.tabs.create} onPress={() => router.push('/create')}
          style={({ pressed }) => [styles.create, pressed && { transform: [{ scale: 0.94 }] }]}>
          <Ball size={42} />
        </Pressable>
      </View>
      {item(TABS[2])}
      {item(TABS[3])}
    </GlassView>
    </View>
  );
}

/** Gap between the screen bottom and the floating bar: tucked into the home-indicator area. */
export const tabBarBottom = (safeBottom: number) => Math.max(safeBottom - space.sm, space.md);

const styles = themed(() => StyleSheet.create({
  float: { position: 'absolute', left: space.lg, right: space.lg, borderRadius: radii.pill, shadowColor: colors.shadow, shadowOpacity: 0.25, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 12 },
  bar: { height: sizes.tabBar, flexDirection: 'row', alignItems: 'center', borderRadius: radii.pill, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, paddingHorizontal: space.sm },
  item: { flex: 1, alignItems: 'center', gap: 4, minHeight: 44, justifyContent: 'center' },
  create: { width: 52, height: 52, borderRadius: 26, borderWidth: 3, borderColor: colors.accent, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  marker: { position: 'absolute', top: 3, left: 0 },
}));
