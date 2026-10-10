import { Pressable, StyleSheet, View } from 'react-native';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, formatDayTime, formatDeadline, formatKm, formatSeat } from '@/lib/format';
import { confirmedCount } from '@/lib/mock';
import type { Match } from '@/lib/types';
import { useAuthState } from '@/lib/auth';
import { AngledBox } from './Angled';
import { ProgressBar } from './ProgressBar';
import { T } from './T';

/** "Senin maçın" / "Bu maçtasın" / "Katıl" for the signed-in user. */
export function useMatchCta(match: Match): string {
  const auth = useAuthState();
  const myId = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.id : undefined;
  return match.organizer.id === myId ? tr.explore.yours : match.participants.some((p) => p.person.id === myId) ? tr.match.alreadyIn : tr.common.join;
}

export function MatchCard({ match, onPress, compact }: { match: Match; onPress?: () => void; compact?: boolean }) {
  const cta = useMatchCta(match);
  const count = confirmedCount(match);
  const need = Math.max(0, match.minPlayers - count);
  const fill = count / match.capacity;
  const shortName = match.pitch.name.replace(' Halı Saha', '');
  const title = match.womenOnly ? `${shortName} · ${tr.explore.womenOnly}` : `${shortName} · ${FORMAT_LABEL[match.format]}`;
  // Private matches never show in Keşfet, only in Maçlarım and via their link: say so on the card.
  const fullTitle = match.isPrivate ? `${title} · ${tr.create.privateMatch}` : title;
  const place = [shortName, formatKm(match.pitch.distanceKm), match.womenOnly && tr.explore.womenOnly, match.isPrivate && tr.create.privateMatch,
    match.keeperWanted && tr.explore.keeperWanted, cta !== tr.common.join && cta].filter(Boolean).join(' · ');
  const stateColor = need > 0 ? colors.gold : colors.success;
  // Gold badge once the squad is nearly full, silver before — a glance tells the hot games apart.
  const [badgeA, badgeB] = fill >= 0.75 ? [colors.cardGoldA, colors.cardGoldB] : [colors.cardSilverA, colors.cardSilverB];

  return (
    <Pressable onPress={onPress} disabled={!onPress} accessibilityRole="button" accessibilityLabel={`${formatDayTime(match.startsAt)}, ${fullTitle}`}
      style={({ pressed }) => pressed && { opacity: 0.9 }}>
      <AngledBox cut="panel" fill={colors.panel} stroke={colors.line} style={styles.tile}>
        <AngledBox cut="card" gradient={[badgeA, badgeB]} gradientAngle="diag" style={styles.badge}>
          <T v="condensed" color={colors.cardInk}>{match.format.toUpperCase()}</T>
        </AngledBox>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="condensed" style={{ fontSize: 21, lineHeight: 22 }} numberOfLines={1}>{formatDayTime(match.startsAt)}</T>
          <T v="small" numberOfLines={1} style={{ fontSize: 12 }}>{place}</T>
          {!compact ? <T v="small" numberOfLines={1} style={{ fontSize: 12 }}>{tr.explore.closes(formatDeadline(match.joinDeadline))}</T> : null}
          <View style={{ marginTop: 4 }}><ProgressBar value={fill} height={5} color={need > 0 ? colors.goldFillB : colors.success} /></View>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <T v="condensed">{formatSeat(match.seatPriceKurus)}</T>
          <T v="condensed" color={stateColor} style={{ fontSize: 12, lineHeight: 14 }}>{need > 0 ? `${count}/${match.capacity}` : tr.explore.confirmed}</T>
        </View>
      </AngledBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 11, paddingLeft: 14, paddingRight: 20 },
  badge: { width: 52, height: 56, alignItems: 'center', justifyContent: 'center', paddingBottom: 6 },
});

/** Placeholder with a match tile's shape while the first list loads. */
export function MatchCardSkeleton() {
  const bar = (width: number | `${number}%`, height = 12) => <View style={{ width, height, backgroundColor: colors.surface2 }} />;
  return (
    <View accessible accessibilityLabel={tr.common.loading}>
      <AngledBox cut="panel" fill={colors.panel} stroke={colors.line} style={styles.tile}>
        <AngledBox cut="card" fill={colors.surface2} style={styles.badge} />
        <View style={{ flex: 1, gap: 6 }}>{bar('60%', 18)}{bar('80%')}{bar('100%', 5)}</View>
      </AngledBox>
    </View>
  );
}
