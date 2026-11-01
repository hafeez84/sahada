import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AccessibilityInfo, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import Animated, {
  Easing, FadeInUp, FadeOut, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming, ZoomIn,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';
import { colors, space, themed } from '@/theme/tokens';
import { AngledBox } from './Angled';
import { T } from './T';

/**
 * Motion studies from design/fifa/Motion*.dc.html. Everything checks useReducedMotion(): with it on,
 * the end state shows at once (haptics still fire, they aren't motion).
 */

/**
 * True once `value` turns true after having been false while mounted. Pass undefined while the data
 * isn't loaded yet, so the first load doesn't count as a change.
 */
export function useBecameTrue(value: boolean | undefined) {
  const prev = useRef(value);
  const [fired, setFired] = useState(false);
  useEffect(() => {
    if (value === true && prev.current === false) setFired(true);
    prev.current = value;
  }, [value]);
  return [fired, () => setFired(false)] as const;
}

export const hapticSuccess = () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
export const hapticLight = () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});

/** Gold angled band sweeping across the screen once (entering a match lobby). */
export function GoldWipe() {
  const { width } = useWindowDimensions();
  const reduce = useReducedMotion();
  const x = useSharedValue(-width * 1.4);
  const [done, setDone] = useState(reduce);
  useEffect(() => {
    if (reduce) return;
    x.value = withTiming(width * 1.4, { duration: 520, easing: Easing.inOut(Easing.cubic) });
    const t = setTimeout(() => setDone(true), 560);
    return () => clearTimeout(t);
  }, [reduce, width, x]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { skewX: '-18deg' }] }));
  if (done) return null;
  return <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { width: width * 0.9, left: width * 0.05, backgroundColor: colors.cardGoldA, opacity: 0.9 }, style]} />;
}

/** "KADRODASIN!" — pops in over the lobby after joining, then fades (MotionJoin). */
export function JoinToast({ label, onDone }: { label: string; onDone: () => void }) {
  useEffect(() => { hapticSuccess(); const t = setTimeout(onDone, 2200); return () => clearTimeout(t); }, [onDone]);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]}>
      <Animated.View entering={ZoomIn.springify().damping(12)} exiting={FadeOut} accessibilityLiveRegion="polite">
        <AngledBox cut="button" fill={colors.cardGoldA} style={{ paddingHorizontal: 28, paddingVertical: 12 }}>
          <T v="hero" color={colors.onAccent} style={{ fontSize: 30, lineHeight: 32 }} numberOfLines={1}>{label}</T>
        </AngledBox>
      </Animated.View>
    </View>
  );
}

/**
 * "Yerin bırakıldı" and similar: a short line at the top after an action that has no screen of its own
 * to show it. Never blocks taps (an Alert would wait for "OK"); screen readers hear it. Rendered once in
 * the root layout; any screen calls showToast().
 */
let toast: { id: number; text: string } | null = null;
const toastListeners = new Set<() => void>();
const setToast = (t: typeof toast) => { toast = t; toastListeners.forEach((l) => l()); };
export function showToast(text: string) {
  setToast({ id: (toast?.id ?? 0) + 1, text });
  AccessibilityInfo.announceForAccessibility(text);
}

export function Toaster() {
  const t = useSyncExternalStore((on) => { toastListeners.add(on); return () => toastListeners.delete(on); }, () => toast);
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!t) return;
    hapticSuccess();
    const timer = setTimeout(() => { if (toast?.id === t.id) setToast(null); }, 3000);
    return () => clearTimeout(timer);
  }, [t]);
  if (!t) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: insets.top + space.sm, left: space.lg, right: space.lg, alignItems: 'center' }}>
      <Animated.View key={t.id} entering={FadeInUp} exiting={FadeOut}>
        <AngledBox cut="button" fill={colors.accentFill} style={{ paddingHorizontal: 22, paddingVertical: 10 }}>
          <T v="bodyBold" color={colors.onAccent} numberOfLines={2} style={{ textAlign: 'center' }}>{t.text}</T>
        </AngledBox>
      </Animated.View>
    </View>
  );
}

const CONFETTI = Array.from({ length: 30 }, (_, i) => {
  // Stable pseudo-random spread (no Math.random, so it renders the same every time).
  const r = (n: number) => { const x = Math.sin(i * 12.9898 + n * 78.233) * 43758.5453; return x - Math.floor(x); };
  return { left: r(1), w: 6 + Math.round(r(2) * 6), h: 10 + Math.round(r(3) * 10), dur: 1400 + Math.round(r(4) * 900), delay: 380 + Math.round(r(5) * 500), c: i % 5 };
});

function Piece({ p, height }: { p: (typeof CONFETTI)[number]; height: number }) {
  const y = useSharedValue(-60);
  useEffect(() => { y.value = withDelay(p.delay, withTiming(height + 40, { duration: p.dur, easing: Easing.bezier(0.2, 0.6, 0.4, 1) })); }, [p, height, y]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.value }, { rotate: `${(y.value / height) * 720}deg` }] }));
  const color = [colors.cardGoldA, colors.accentFill, colors.success, colors.chalkWhite, colors.cardGoldB][p.c];
  return <Animated.View style={[{ position: 'absolute', top: 0, left: `${p.left * 100}%`, width: p.w, height: p.h, backgroundColor: color }, style]} />;
}

/** "MAÇ ONAYLANDI" stamp with a short shake and falling confetti (MotionConfirmed). Closes itself and never blocks taps. */
export function ConfirmedStamp({ title, sub, onDone }: { title: string; sub?: string; onDone: () => void }) {
  const { height } = useWindowDimensions();
  const reduce = useReducedMotion();
  const scale = useSharedValue(reduce ? 1 : 3);
  const shake = useSharedValue(0);
  useEffect(() => {
    hapticSuccess();
    if (!reduce) {
      scale.value = withSequence(withTiming(0.92, { duration: 310 }), withTiming(1.04, { duration: 80 }), withTiming(1, { duration: 130 }));
      shake.value = withDelay(420, withSequence(...[-6, 5, -3, 2, 0].map((v) => withTiming(v, { duration: 72 }))));
    }
    const t = setTimeout(onDone, 3200);
    return () => clearTimeout(t);
  }, [reduce, scale, shake, onDone]);
  const stamp = useAnimatedStyle(() => ({ opacity: scale.value > 2.5 ? 0 : 1, transform: [{ translateX: shake.value }, { scale: scale.value }, { rotate: '-8deg' }] }));
  return (
    <View pointerEvents="none" accessibilityLiveRegion="polite" style={[StyleSheet.absoluteFill, styles.dim]}>
      {reduce ? null : CONFETTI.map((p, i) => <Piece key={i} p={p} height={height} />)}
      <Animated.View style={[styles.stamp, stamp]}>
        <T v="hero" color={colors.success} style={{ fontSize: 52, lineHeight: 50, textAlign: 'center' }}>{title}</T>
      </Animated.View>
      {sub ? <T v="bodySemi" style={{ marginTop: 28, textAlign: 'center', paddingHorizontal: 32 }}>{sub}</T> : null}
    </View>
  );
}

const APath = Animated.createAnimatedComponent(Path);

/** Green ring + drawn tick after a check-in (MotionCheckIn): ring 700 ms, tick 420 ms. */
export function CheckBurst({ size = 120, instant }: { size?: number; instant?: boolean }) {
  const reduce = useReducedMotion() || !!instant;
  const ring = useSharedValue(reduce ? 1 : 0);
  const tick = useSharedValue(reduce ? 0 : 120);
  const pop = useSharedValue(reduce ? 1 : 0.4);
  useEffect(() => {
    if (instant) return;
    hapticSuccess();
    if (reduce) return;
    pop.value = withSpring(1, { damping: 9, stiffness: 180 });
    ring.value = withTiming(1, { duration: 700, easing: Easing.out(Easing.quad) });
    tick.value = withDelay(250, withTiming(0, { duration: 420 }));
  }, [instant, reduce, ring, tick, pop]);
  const ringStyle = useAnimatedStyle(() => ({ opacity: reduce ? 0 : 0.8 * (1 - ring.value), transform: [{ scale: 0.8 + 1.1 * ring.value }] }));
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));
  const tickProps = useAnimatedProps(() => ({ strokeDashoffset: tick.value }));
  return (
    <View style={{ width: size * 1.9, height: size * 1.9, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={[{ position: 'absolute', width: size, height: size, borderRadius: size / 2, borderWidth: 4, borderColor: colors.success }, ringStyle]} />
      <Animated.View style={[{ width: size, height: size, borderRadius: size / 2, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' }, popStyle]}>
        <Svg width={size * 0.53} height={size * 0.53} viewBox="0 0 64 64" fill="none">
          <APath d="M14 33l12 12 24-26" stroke={colors.onAccent} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={120} animatedProps={tickProps} />
        </Svg>
      </Animated.View>
    </View>
  );
}

/** Spinning gold rays behind the MVP card once it's revealed. */
export function Rays({ size }: { size: number }) {
  const reduce = useReducedMotion();
  const turn = useSharedValue(0);
  useEffect(() => { if (!reduce) turn.value = withRepeat(withTiming(360, { duration: 9000, easing: Easing.linear }), -1); }, [reduce, turn]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${turn.value}deg` }] }));
  const r = size / 2;
  const rays = Array.from({ length: 12 }, (_, i) => {
    const a0 = (i * 30 * Math.PI) / 180, a1 = ((i * 30 + 10) * Math.PI) / 180;
    return `M${r} ${r}L${r + r * Math.cos(a0)} ${r + r * Math.sin(a0)}L${r + r * Math.cos(a1)} ${r + r * Math.sin(a1)}Z`;
  }).join('');
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: size, height: size }, style]}>
      <Svg width={size} height={size}><Path d={rays} fill={colors.cardGoldA} opacity={0.22} /><Circle cx={r} cy={r} r={r * 0.2} fill="none" /></Svg>
    </Animated.View>
  );
}

/** Card back → shake → flip to the face (MotionMvp). `face` renders once the flip passes 90°. */
export function FlipReveal({ back, face, width, instant }: { back: React.ReactNode; face: React.ReactNode; width: number; instant?: boolean }) {
  const reduce = useReducedMotion() || !!instant;
  const rot = useSharedValue(reduce ? 180 : 0);
  const shake = useSharedValue(0);
  const [shown, setShown] = useState(reduce);
  useEffect(() => {
    if (reduce) return;
    shake.value = withSequence(...Array.from({ length: 4 }, () => withSequence(withTiming(-3, { duration: 75 }), withTiming(3, { duration: 75 }))), withTiming(0, { duration: 50 }));
    rot.value = withDelay(650, withTiming(180, { duration: 700, easing: Easing.inOut(Easing.quad) }));
    const t = setTimeout(() => { setShown(true); hapticSuccess(); }, 1000);
    return () => clearTimeout(t);
  }, [reduce, rot, shake]);
  const style = useAnimatedStyle(() => {
    const flip = rot.value <= 90 ? rot.value : rot.value - 180; // the face comes up the right way round
    return { transform: [{ perspective: 900 }, { rotate: `${shake.value}deg` }, { rotateY: `${flip}deg` }, { scale: 1 + 0.08 * Math.sin((rot.value / 180) * Math.PI) }] };
  });
  return <Animated.View style={[{ width }, style]}>{shown ? face : back}</Animated.View>;
}

const styles = themed(() => StyleSheet.create({
  dim: { backgroundColor: colors.overlay, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  stamp: { borderWidth: 5, borderColor: colors.success, paddingHorizontal: 26, paddingVertical: 18 },
}));
