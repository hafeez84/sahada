import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSequence, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { LogoMark, NightBackdrop, T } from '@/components';
import { colors, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useAuthState } from '@/lib/auth';
import { introSeen } from '@/lib/intro';
import { startRoute } from '@/lib/mode';

const ARect = Animated.createAnimatedComponent(Rect);
const APath = Animated.createAnimatedComponent(Path);
const ACircle = Animated.createAnimatedComponent(Circle);
const DASH = 700;
const WORD_W = 260;
const ease = Easing.bezier(0.2, 0.8, 0.2, 1);

/**
 * Launch intro (design/fifa Splash, ~1.6 s): pitch lines draw, the pin drops, SAHADA wipes in with a
 * gold shine, the motto fades up. Then route by session; a first signed-out launch gets the intro.
 */
export default function Splash() {
  const router = useRouter();
  const auth = useAuthState();
  const reduce = useReducedMotion();
  const { width } = useWindowDimensions();
  const [done, setDone] = useState(false);

  const lines = useSharedValue(reduce ? 0 : DASH);
  const pin = useSharedValue(reduce ? 0 : -260);
  const word = useSharedValue(reduce ? 1 : 0);
  const shine = useSharedValue(-160);
  const motto = useSharedValue(reduce ? 1 : 0);
  const bar = useSharedValue(reduce ? 1 : 0);

  useEffect(() => {
    if (reduce) { setDone(true); return; }
    lines.value = withTiming(0, { duration: 900, easing: Easing.out(Easing.quad) });
    pin.value = withSequence(withTiming(12, { duration: 450, easing: Easing.in(Easing.quad) }), withTiming(-6, { duration: 150 }), withTiming(0, { duration: 150 }));
    word.value = withDelay(850, withTiming(1, { duration: 500, easing: ease }));
    shine.value = withDelay(1350, withTiming(320, { duration: 700 }));
    motto.value = withDelay(1250, withTiming(1, { duration: 400 }));
    bar.value = withDelay(200, withTiming(1, { duration: 1600 }));
    const t = setTimeout(() => setDone(true), 1800);
    return () => clearTimeout(t);
  }, [reduce, lines, pin, word, shine, motto, bar]);

  // Hold the splash until the animation ends and the session is known, then send the user on.
  useEffect(() => {
    if (!done || auth.status === 'loading') return;
    if (auth.status === 'ready') startRoute().then((r) => router.replace(r)).catch(() => router.replace('/explore'));
    // Unfinished sign-up resumes at the city step: city and role (player or pitch admin) come before the profile.
    else if (auth.status === 'needsProfile') router.replace('/city');
    else introSeen().then((seen) => router.replace(seen ? '/welcome' : '/intro'));
  }, [done, auth.status, router]);

  const lineProps = useAnimatedProps(() => ({ strokeDashoffset: lines.value }));
  const pinStyle = useAnimatedStyle(() => ({ transform: [{ translateY: pin.value }], opacity: pin.value < -200 ? 0 : 1 }));
  const wordStyle = useAnimatedStyle(() => ({ width: WORD_W * word.value, transform: [{ translateX: -18 * (1 - word.value) }] }));
  const shineStyle = useAnimatedStyle(() => ({ transform: [{ translateX: shine.value }, { skewX: '-20deg' }] }));
  const mottoStyle = useAnimatedStyle(() => ({ opacity: motto.value, transform: [{ translateY: 8 * (1 - motto.value) }] }));
  const barStyle = useAnimatedStyle(() => ({ width: `${bar.value * 100}%` }));

  return (
    <View style={styles.root}>
      <NightBackdrop />
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 390 844" preserveAspectRatio="xMidYMid slice" fill="none" stroke={colors.chalk} strokeWidth={2} pointerEvents="none">
        <ARect x={24} y={40} width={342} height={764} strokeDasharray={DASH} animatedProps={lineProps} />
        <APath d="M24 422h342" strokeDasharray={DASH} animatedProps={lineProps} />
        <ACircle cx={195} cy={422} r={78} strokeDasharray={DASH} animatedProps={lineProps} />
      </Svg>
      <Pressable accessibilityRole="button" accessibilityLabel={tr.common.continue} onPress={() => setDone(true)} style={styles.center}>
        <Animated.View style={pinStyle}><LogoMark size={96} /></Animated.View>
        <View style={{ width: Math.min(WORD_W, width - 40), alignItems: 'center' }}>
          <Animated.View style={[styles.wordClip, wordStyle]}>
            <T v="hero" style={styles.word} numberOfLines={1}>{tr.brand.name}</T>
            <Animated.View style={[styles.shine, shineStyle]} pointerEvents="none" />
          </Animated.View>
        </View>
        <Animated.View style={mottoStyle}>
          <T v="kicker" color={colors.gold} style={{ fontSize: 15, letterSpacing: 4 }}>{tr.brand.motto}</T>
        </Animated.View>
      </Pressable>
      <View style={styles.track}><Animated.View style={[styles.bar, barStyle]} /></View>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md },
  wordClip: { height: 66, overflow: 'hidden', alignSelf: 'flex-start' },
  word: { fontSize: 64, lineHeight: 66, letterSpacing: 6, width: WORD_W, textAlign: 'center' },
  shine: { position: 'absolute', top: 0, left: 0, width: 60, height: 66, backgroundColor: colors.cardGoldA, opacity: 0.45 },
  track: { alignSelf: 'center', width: 120, height: 4, backgroundColor: colors.track, marginBottom: 70, overflow: 'hidden' },
  bar: { height: 4, backgroundColor: colors.accentFill },
}));
