import { Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { colors, fonts } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { CARD_ATTRS, type PlayerCardData } from '@/lib/queries';
import { avatarSource } from '@/lib/avatars';
import { AngledBox } from './Angled';
import { T } from './T';

// FIFA-card silhouette in a 300×420 box: clipped top corners, pointed bottom.
const SHAPE = 'M28 0 H272 L300 26 V352 Q300 372 284 380 L150 420 L16 380 Q0 372 0 352 V26 Z';
const INNER = 'M34 10 H266 L290 32 V348 Q290 364 277 371 L150 408 L23 371 Q10 364 10 348 V32 Z';

/** Bronze < 65 ≤ silver < 75 ≤ gold, as in FIFA. */
export const tier = (ovr: number): [string, string] =>
  ovr >= 75 ? [colors.cardGoldA, colors.cardGoldB] : ovr >= 65 ? [colors.cardSilverA, colors.cardSilverB] : [colors.cardBronzeA, colors.cardBronzeB];

/** FIFA-style player card: overall + position, avatar, photo or initials (in that order), name, six attributes. */
export function PlayerCard({ card, name, initials, photoUri, avatar, width = 300 }: {
  card: PlayerCardData; name: string; initials: string; photoUri?: string | null; avatar?: string | null; width?: number;
}) {
  const k = width / 300;
  const [top, bottom] = tier(card.overall);
  const pos = card.position ? tr.card.positions[card.position] ?? '' : '';
  const a11y = tr.card.a11y(name, card.overall, pos,
    CARD_ATTRS.map((a) => `${tr.card.attrNames[a]} ${card.attrs[a]}`).join(', '));
  const stat = (a: (typeof CARD_ATTRS)[number]) => (
    <View key={a} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 * k }}>
      <T style={{ fontFamily: fonts.display, fontSize: 24 * k, lineHeight: 26 * k, color: colors.cardInk, minWidth: 30 * k, textAlign: 'right' }}>{card.attrs[a]}</T>
      <T style={{ fontFamily: fonts.displaySemi, fontSize: 18 * k, lineHeight: 22 * k, color: colors.cardInkMuted }}>{tr.card.attrs[a]}</T>
    </View>
  );
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={a11y} style={{ width, height: width * 1.4, alignSelf: 'center' }}>
      <Svg width={width} height={width * 1.4} viewBox="0 0 300 420" style={StyleSheet.absoluteFill}>
        <Defs>
          <LinearGradient id="tier" x1="0" y1="0" x2="0.4" y2="1">
            <Stop offset="0" stopColor={top} />
            <Stop offset="1" stopColor={bottom} />
          </LinearGradient>
        </Defs>
        <Path d={SHAPE} fill="url(#tier)" />
        <Path d={INNER} fill="none" stroke={colors.cardInk} strokeOpacity={0.25} strokeWidth={1.5} />
      </Svg>

      {/* Overall + position, top left */}
      <View style={{ position: 'absolute', left: 32 * k, top: 36 * k, alignItems: 'center' }}>
        <T style={{ fontFamily: fonts.display, fontSize: 60 * k, lineHeight: 60 * k, color: colors.cardInk }}>{card.overall}</T>
        <T style={{ fontFamily: fonts.display, fontSize: 24 * k, lineHeight: 26 * k, color: colors.cardInk }}>{pos}</T>
      </View>

      {/* Photo or initials */}
      <View style={{ position: 'absolute', right: 34 * k, top: 34 * k, width: 150 * k, height: 150 * k, borderRadius: 75 * k, overflow: 'hidden',
        backgroundColor: colors.cardInk, alignItems: 'center', justifyContent: 'center', borderWidth: 3 * k, borderColor: colors.cardInkMuted }}>
        {avatarSource(avatar) || photoUri ? (
          <Image source={avatarSource(avatar) ?? { uri: photoUri! }} style={{ width: '100%', height: '100%' }} accessibilityIgnoresInvertColors />
        ) : (
          <T style={{ fontFamily: fonts.display, fontSize: 56 * k, lineHeight: 60 * k, color: top }}>{initials}</T>
        )}
      </View>

      {/* Name */}
      <View style={{ position: 'absolute', left: 20 * k, right: 20 * k, top: 200 * k, alignItems: 'center' }}>
        <T numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: fonts.display, fontSize: 30 * k, lineHeight: 34 * k, color: colors.cardInk, textTransform: 'uppercase' }}>{name}</T>
        <View style={{ width: 200 * k, height: 1.5, backgroundColor: colors.cardInk, opacity: 0.3, marginTop: 4 * k }} />
      </View>

      {/* Six attributes: two columns of three */}
      <View style={{ position: 'absolute', left: 0, right: 0, top: 252 * k, flexDirection: 'row', justifyContent: 'center', gap: 34 * k }}>
        <View style={{ gap: 6 * k }}>{CARD_ATTRS.slice(0, 3).map(stat)}</View>
        <View style={{ width: 1.5, backgroundColor: colors.cardInk, opacity: 0.3 }} />
        <View style={{ gap: 6 * k }}>{CARD_ATTRS.slice(3).map(stat)}</View>
      </View>
    </View>
  );
}

/**
 * Small FUT card for lobby slots and vote grids (design/fifa Lobby, MotionJoin): overall over initials.
 * With no `overall` it is an open slot — dashed volt outline, "+" and the label (e.g. KATIL).
 */
export function MiniCard({ overall, label, a11y, onPress, width = 76 }: { overall?: number; label: string; a11y: string; onPress?: () => void; width?: number }) {
  const open = overall == null;
  const body = (
    <AngledBox cut="card" gradient={open ? undefined : tier(overall)} gradientAngle="diag" fill={open ? colors.slotBg : undefined}
      stroke={open ? colors.accent : undefined} strokeWidth={1.5} dashed={open} style={{ width, height: width * 1.24, alignItems: 'center', justifyContent: 'center', paddingBottom: width * 0.1 }}>
      <T v="condensed" color={open ? colors.accent : colors.cardInk} style={{ fontSize: 17 }}>{open ? '+' : String(overall)}</T>
      <T v="condensed" color={open ? colors.accent : colors.cardInk} numberOfLines={1} style={{ fontSize: 13, lineHeight: 15 }}>{label}</T>
    </AngledBox>
  );
  return onPress ? (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={onPress} hitSlop={4} style={({ pressed }) => pressed && { opacity: 0.85 }}>{body}</Pressable>
  ) : (
    <View accessible accessibilityLabel={a11y}>{body}</View>
  );
}

/**
 * Small FUT card with overall + position, initials, name and age (lobby slots, Kadroya gir).
 * Fills its container's width; `scale` sizes the type and height (1 = the 100pt lobby slot).
 */
export function FutMini({ overall, pos, initials, name, age, scale = 1, highlight, avatar }: {
  overall?: number; pos?: string; initials: string; name: string; age?: number | null; scale?: number; highlight?: boolean; avatar?: string | null;
}) {
  const pic = avatarSource(avatar);
  const k = scale;
  return (
    <AngledBox cut="card" gradient={tier(overall ?? 70)} gradientAngle="diag" stroke={highlight ? colors.accentFill : undefined} strokeWidth={2.5}
      style={{ height: 100 * k, alignItems: 'center', paddingTop: 6 * k }}>
      <View style={{ position: 'absolute', left: 8 * k, top: 7 * k, alignItems: 'center' }}>
        <T v="condensed" color={colors.cardInk} style={{ fontSize: 17 * k, lineHeight: 17 * k }}>{overall ?? ''}</T>
        <T v="condensed" color={colors.cardInk} style={{ fontSize: 10 * k, lineHeight: 12 * k }}>{pos ?? ''}</T>
      </View>
      <View style={{ width: 36 * k, height: 36 * k, borderRadius: 18 * k, marginLeft: 18 * k, backgroundColor: colors.cardInk, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
        {pic ? <Image source={pic} style={{ width: '100%', height: '100%' }} accessibilityIgnoresInvertColors />
          : <T v="condensed" color={colors.cardGoldA} style={{ fontSize: 15 * k, lineHeight: 17 * k }}>{initials}</T>}
      </View>
      <T v="condensed" color={colors.cardInk} numberOfLines={1} style={{ fontSize: 13 * k, lineHeight: 15 * k, marginTop: 3 * k, paddingHorizontal: 6 }}>{name}</T>
      {age != null ? <T v="label" color={colors.cardInk} style={{ fontSize: 10 * k, lineHeight: 12 * k, letterSpacing: 0 }}>{tr.match.ageShort(age)}</T> : null}
    </AngledBox>
  );
}
