import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect } from 'react-native-svg';
import { useRouter } from 'expo-router';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { OWNER_HOME, useAppMode } from '@/lib/mode';
import { Button } from './Button';
import { Icon } from './Icon';
import { T } from './T';

const W = 220;
const H = 150;
// Goal mouth inside the drawing (posts at x 60/200, crossbar y 30, ground y 120).
const NET_X = 60;
const NET_Y = 30;
const NET_W = 140;
const NET_H = 90;

export function Ball({ size }: { size: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Circle cx={12} cy={12} r={11} fill={colors.surface} stroke={colors.ball} strokeWidth={1.6} />
      <Path d="M12 7.5l3.4 2.5-1.3 4h-4.2l-1.3-4z" fill={colors.ball} />
      <Path d="M12 7.5V3.2M15.4 10l4-1.3M14.1 14l2.4 3.4M9.9 14l-2.4 3.4M8.6 10l-4-1.3" stroke={colors.ball} strokeWidth={1.2} />
    </Svg>
  );
}

/** A ball arcing into a goal net, looping. Decorative: callers own the accessible "loading" label. */
export function GoalLoader({ size = 1 }: { size?: number }) {
  const t = useRef(new Animated.Value(0)).current; // ball flight 0 → 1
  const bulge = useRef(new Animated.Value(0)).current; // net kick 0 → 1 → 0
  const [still, setStill] = useState(false);

  useEffect(() => {
    let loop: Animated.CompositeAnimation | undefined;
    AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) { setStill(true); t.setValue(1); return; }
      loop = Animated.loop(
        Animated.sequence([
          Animated.timing(t, { toValue: 1, duration: 750, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.sequence([
            Animated.timing(bulge, { toValue: 1, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: true }),
            Animated.timing(bulge, { toValue: 0, duration: 260, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          ]),
          Animated.delay(250),
          Animated.timing(t, { toValue: 0, duration: 0, useNativeDriver: true }),
        ]),
      );
      loop.start();
    });
    return () => loop?.stop();
  }, [t, bulge]);

  // Kick-off from bottom-left, rise, drop into the top-right of the net.
  const translateX = t.interpolate({ inputRange: [0, 1], outputRange: [-10, 150] });
  const translateY = t.interpolate({ inputRange: [0, 0.5, 1], outputRange: [118, 18, 46] });
  const scale = t.interpolate({ inputRange: [0, 1], outputRange: [1.25, 0.8] });
  const rotate = t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '540deg'] });
  const netScaleX = bulge.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] });
  const netScaleY = bulge.interpolate({ inputRange: [0, 1], outputRange: [1, 0.96] });

  const nets: React.ReactNode[] = [];
  for (let x = NET_X + 14; x < NET_X + NET_W; x += 14) nets.push(<Line key={`v${x}`} x1={x} y1={NET_Y} x2={x} y2={NET_Y + NET_H} stroke={colors.netLine} strokeWidth={1} />);
  for (let y = NET_Y + 15; y < NET_Y + NET_H; y += 15) nets.push(<Line key={`h${y}`} x1={NET_X} y1={y} x2={NET_X + NET_W} y2={y} stroke={colors.netLine} strokeWidth={1} />);

  return (
    <View style={{ width: W * size, height: H * size }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={{ transform: [{ scale: size }], width: W, height: H, transformOrigin: 'top left' }}>
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, transform: [{ scaleX: netScaleX }, { scaleY: netScaleY }] }}>
          <Svg width={W} height={H}>
            <Rect x={NET_X} y={NET_Y} width={NET_W} height={NET_H} fill={colors.surface2} />
            {nets}
            {/* posts + crossbar */}
            <Path d={`M${NET_X} ${NET_Y + NET_H} V${NET_Y} H${NET_X + NET_W} V${NET_Y + NET_H}`} stroke={colors.text} strokeWidth={5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
            <Line x1={0} y1={NET_Y + NET_H} x2={W} y2={NET_Y + NET_H} stroke={colors.borderStrong} strokeWidth={2} />
          </Svg>
        </Animated.View>
        <Animated.View style={{ position: 'absolute', left: 0, top: 0, transform: still ? [{ translateX: 150 }, { translateY: 46 }, { scale: 0.8 }] : [{ translateX }, { translateY }, { scale }, { rotate }] }}>
          <Ball size={26} />
        </Animated.View>
      </View>
    </View>
  );
}

/** Full-screen placeholder while a screen's data loads. */
/**
 * Full-screen wait. When the load failed (`error`, e.g. server down or offline for too long) it
 * offers a retry instead of spinning forever.
 */
export function Loading({ error, onRetry }: { error?: boolean; onRetry?: () => unknown } = {}) {
  if (error) return <ErrorState onRetry={onRetry} full />;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={tr.common.loading}
      style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
      <GoalLoader size={0.8} />
    </View>
  );
}

/** "Yüklenemedi · Tekrar dene" — in place of a list, or full screen (with a way back). */
export function ErrorState({ onRetry, full }: { onRetry?: () => unknown; full?: boolean }) {
  const router = useRouter();
  const mode = useAppMode();
  return (
    <View style={[{ alignItems: 'center', gap: space.sm, padding: space.xl }, full && { flex: 1, justifyContent: 'center', backgroundColor: colors.bg }]}>
      <Icon name="info" size={28} color={colors.textMuted} />
      <T v="title">{tr.common.loadFailed}</T>
      <T v="muted" style={{ textAlign: 'center' }}>{tr.common.loadFailedBody}</T>
      {onRetry ? <Button small label={tr.common.retry} onPress={() => onRetry()} style={{ marginTop: space.sm }} /> : null}
      {/* Opened from a link there is nothing to go back to: leave to this mode's home screen. */}
      {full ? <Button small variant="ghost" label={router.canGoBack() ? tr.common.back : tr.common.close}
        onPress={() => (router.canGoBack() ? router.back() : router.replace(mode === 'owner' ? OWNER_HOME : '/explore'))} /> : null}
    </View>
  );
}
