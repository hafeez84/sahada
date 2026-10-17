import { useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, { FadeInDown, FadeInRight, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AngledBox, Button, FutMini, LinesBackdrop, LogoMark, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { markIntroSeen } from '@/lib/intro';

const CROWD = [
  { x: 0.05, y: 120, rot: '-10deg', ini: 'EA', name: 'Emre A.', age: 26, pos: 'OS', ovr: 84 },
  { x: 0.29, y: 70, rot: '-3deg', ini: 'DY', name: 'Deniz Y.', age: 24, pos: 'DF', ovr: 72 },
  { x: 0.52, y: 80, rot: '5deg', ini: 'OT', name: 'Onur T.', age: 28, pos: 'FV', ovr: 81 },
  { x: 0.73, y: 150, rot: '12deg', ini: 'CD', name: 'Can D.', age: 31, pos: 'DF', ovr: 61 },
  { x: 0.38, y: 200, rot: '2deg', ini: 'MK', name: 'Mert K.', age: 26, pos: 'OS', ovr: 79 },
];

/** "Nasıl çalışır" (design/fifa Intro): four slides on the first signed-out launch, then Hoş geldin. */
export default function Intro() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const scroller = useRef<ScrollView>(null);
  const [slide, setSlide] = useState(0);
  const finish = () => { markIntroSeen(); router.replace('/welcome'); };
  const go = (i: number) => { scroller.current?.scrollTo({ x: i * width }); setSlide(i); };
  const art = 330;

  const visuals = [
    // 0: strangers' cards gathering around a "Tanış!" tag.
    <View key="0" style={{ height: art }}>
      {CROWD.map((c, i) => (
        // The entrance owns the outer transform, so the tilt sits on an inner view.
        <Animated.View key={c.ini} entering={ZoomIn.delay(i * 120).duration(450)} style={{ position: 'absolute', left: c.x * width, top: c.y - 40, width: 86 }}>
          <View style={{ transform: [{ rotate: c.rot }] }}>
            <FutMini overall={c.ovr} pos={c.pos} initials={c.ini} name={c.name} age={c.age} scale={1.1} />
          </View>
        </Animated.View>
      ))}
      <Animated.View entering={ZoomIn.delay(600)} style={{ position: 'absolute', left: width * 0.37, top: -10 }}>
        <AngledBox cut="button" fill={colors.accentFill} style={{ paddingHorizontal: 12, paddingVertical: 6 }}><T v="chip" color={colors.onAccent}>{tr.intro.meet}</T></AngledBox>
      </Animated.View>
    </View>,
    // 1: three steps.
    <View key="1" style={{ height: art, justifyContent: 'center', gap: 12, paddingHorizontal: 22 }}>
      {tr.intro.steps.map(([title, body], i) => (
        <Animated.View key={title} entering={FadeInRight.delay(i * 150).duration(400)}>
          <AngledBox cut="panel" fill={colors.panel} stroke={colors.line} style={styles.step}>
            <AngledBox cut="hex" fill={[colors.cardGoldA, colors.accentFill, colors.success][i]} style={styles.hex}><T v="condensed" color={colors.onAccent} style={{ fontSize: 22 }}>{i + 1}</T></AngledBox>
            <View style={{ flex: 1 }}>
              <T v="condensed" style={{ fontSize: 21, lineHeight: 22 }}>{title}</T>
              <T v="small" style={{ fontSize: 13, lineHeight: 18 }}>{body}</T>
            </View>
          </AngledBox>
        </Animated.View>
      ))}
    </View>,
    // 2: your card and what grows it.
    <View key="2" style={{ height: art, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18 }}>
      <Animated.View entering={ZoomIn.delay(150).duration(500)} style={{ width: 150 }}>
        <FutMini overall={78} pos="OS" initials={tr.intro.you} name={tr.intro.yourCard} scale={2} />
        <View style={styles.mvp}>
          <AngledBox cut="rect" fill={colors.cardInk} style={{ paddingHorizontal: 6, paddingVertical: 1 }}><T v="condensed" color={colors.cardGoldA} style={{ fontSize: 11 }}>{tr.intro.mvpTimes}</T></AngledBox>
        </View>
      </Animated.View>
      <View style={{ width: 140, gap: 10 }}>
        {tr.intro.growth.map(([k, v], i) => (
          <Animated.View key={k} entering={FadeInRight.delay(200 + i * 150)}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <T v="condensed" style={{ fontSize: 13 }}>{k}</T><T v="condensed" color={colors.gold} style={{ fontSize: 13 }}>{v}</T>
            </View>
            <View style={{ height: 6, backgroundColor: colors.track, marginTop: 3 }}><View style={{ width: '78%', height: 6, backgroundColor: colors.goldFillB }} /></View>
          </Animated.View>
        ))}
      </View>
    </View>,
    // 3: a small bracket and the Sahada Kupası badge.
    <View key="3" style={{ height: art, paddingHorizontal: 22, justifyContent: 'center' }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        {[0, 1].map((side) => (
          <View key={side} style={{ gap: 96 }}>
            {[0, 1].map((k) => {
              const i = side * 2 + k;
              const crest = [[colors.cardGoldA, colors.cardGoldB], [colors.cardSilverA, colors.cardSilverB], [colors.cardBronzeA, colors.cardBronzeB], [colors.accentFill, colors.accentFillDeep]][i] as [string, string];
              return (
                <Animated.View key={i} entering={FadeInDown.delay(i * 150)}>
                  <AngledBox cut="panel" fill={colors.panel} stroke={i === 0 ? colors.cardGoldA : i === 3 ? colors.accentFill : colors.line} style={styles.team}>
                    <AngledBox cut="shield" gradient={crest} style={{ width: 22, height: 26 }} />
                    <T v="condensed" style={{ fontSize: 14 }}>{tr.intro.teams[i]}</T>
                  </AngledBox>
                </Animated.View>
              );
            })}
          </View>
        ))}
      </View>
      <View style={[StyleSheet.absoluteFill, { alignItems: 'center', justifyContent: 'center' }]} pointerEvents="none">
        <T v="h1Sm" color={colors.gold}>{tr.intro.vs}</T>
      </View>
      <Animated.View entering={ZoomIn.delay(900)} style={{ position: 'absolute', left: 0, right: 0, bottom: 16, alignItems: 'center' }}>
        <AngledBox cut="button" fill={colors.accentFill} style={{ paddingHorizontal: 12, paddingVertical: 4 }}><T v="kicker" color={colors.onAccent} style={{ fontSize: 13 }}>{tr.intro.cupBadge}</T></AngledBox>
      </Animated.View>
    </View>,
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <LinesBackdrop />
      <View style={[styles.top, { paddingTop: insets.top + space.sm }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} accessible accessibilityLabel={tr.brand.name}>
          <LogoMark size={22} /><T v="condensed" style={{ letterSpacing: 3 }}>{tr.brand.name}</T>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={tr.intro.skip} hitSlop={12} onPress={finish}><T v="bodyBold" color={colors.textMuted}>{tr.intro.skip}</T></Pressable>
      </View>
      <ScrollView ref={scroller} horizontal pagingEnabled showsHorizontalScrollIndicator={false} style={{ flex: 1 }}
        onMomentumScrollEnd={(e) => setSlide(Math.round(e.nativeEvent.contentOffset.x / width))}>
        {visuals.map((v, i) => (
          <View key={i} style={{ width }}>
            {/* Only the visible slide mounts its art, so its entrance plays each time it comes into view. */}
            {i === slide ? v : <View style={{ height: art }} />}
            <View style={{ paddingHorizontal: 22, gap: 12 }}>
              <T v="hero" style={{ fontSize: 44, lineHeight: 44 }}>{tr.intro.titles[i][0]} <T v="hero" color={colors.accent} style={{ fontSize: 44, lineHeight: 44 }}>{tr.intro.titles[i][1]}</T></T>
              <T v="muted" style={{ fontSize: 16, lineHeight: 23 }}>{tr.intro.bodies[i]}</T>
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={styles.dots}>
        {[0, 1, 2, 3].map((i) => (
          <Pressable key={i} accessibilityRole="button" accessibilityLabel={tr.intro.dotA11y(i + 1)} accessibilityState={{ selected: i === slide }} hitSlop={12} onPress={() => go(i)}>
            <AngledBox cut="icon" fill={i === slide ? colors.accentFill : colors.borderStrong} style={{ width: i === slide ? 28 : 12, height: 8 }} />
          </Pressable>
        ))}
      </View>
      <View style={{ paddingHorizontal: 22, paddingBottom: insets.bottom + space.lg }}>
        {slide < 3 ? <Button label={tr.intro.next} onPress={() => go(slide + 1)} /> : <Button variant="gold" label={tr.intro.go} onPress={finish} />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 22 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, paddingLeft: 16, paddingRight: 24 },
  hex: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  mvp: { position: 'absolute', left: 0, right: 0, bottom: 52, alignItems: 'center' },
  team: { width: 120, height: 44, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 10 },
  dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, paddingVertical: 18 },
});
