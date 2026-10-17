import { Pressable, StyleSheet, View } from 'react-native';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayTime } from '@/lib/format';
import type { Tournament } from '@/lib/types';
import { AngledBox } from './Angled';
import { Icon } from './Icon';
import { ProgressBar } from './ProgressBar';
import { T } from './T';

/** "Sahada Kupası" tile: gold like a trophy (the volt hero is for matches). Pressable when onPress is given. */
export function CupTile({ cup, onPress }: { cup: Tournament; onPress?: () => void }) {
  const ink = colors.onAccent;
  const n = cup.teams.length;
  // Still "open" in the database once the deadline passes; say so instead of "Kayıt açık".
  const regOpen = cup.status === 'open' && cup.registrationDeadline.getTime() > Date.now();
  const body = (
    <AngledBox cut="panel" gradient={[colors.cardGoldA, colors.goldFillB]} gradientAngle="diag" style={styles.tile}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
        <AngledBox cut="button" fill={ink} style={styles.tag}>
          <T v="kicker" color={colors.cardGoldA} style={{ fontSize: 12 }} numberOfLines={1}>{tr.cup.kicker(cup.format.toUpperCase())}</T>
        </AngledBox>
        <T v="kicker" color={ink} style={{ fontSize: 12 }}>{cup.status === 'open' && !regOpen ? tr.cup.regClosed : tr.cup.status[cup.status]}</T>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Icon name="trophy" size={34} color={ink} />
        <View style={{ flex: 1 }}>
          <T v="h1" color={ink} style={{ fontSize: 30, lineHeight: 30 }} numberOfLines={2}>{cup.title}</T>
          <T v="condensed" color={ink} style={{ fontSize: 15 }} numberOfLines={1}>{`${formatDayTime(cup.startsAt)} · ${cup.pitch.name.replace(' Halı Saha', '')}`}</T>
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start' }}>
        <Icon name="gift" size={16} color={ink} />
        <T v="bodySemi" color={ink} style={{ flex: 1, fontSize: 14 }}>{cup.prize}</T>
      </View>
      {cup.status === 'finished' && cup.champion ? (
        <T v="condensed" color={ink} style={{ fontSize: 16 }}>{`${tr.cup.champion}: ${cup.champion.name}`}</T>
      ) : (
        <View style={{ gap: 4 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ flex: 1 }}><ProgressBar value={n / cup.teamCount} height={8} color={ink} track={colors.heroTrack} /></View>
            <T v="condensed" color={ink} style={{ fontSize: 15 }}>{tr.cup.teams(n, cup.teamCount)}</T>
          </View>
          {regOpen ? <T v="label" color={ink} style={{ fontSize: 11 }}>{tr.cup.deadline(formatDayTime(cup.registrationDeadline))}</T> : null}
        </View>
      )}
    </AngledBox>
  );
  if (!onPress) return body;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={tr.cup.a11y(cup.title, formatDayTime(cup.startsAt), tr.cup.teams(n, cup.teamCount))}
      style={({ pressed }) => pressed && { opacity: 0.92 }}>
      {body}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { padding: space.lg, paddingRight: 26, gap: 10 },
  tag: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 3, flexShrink: 1 },
});
