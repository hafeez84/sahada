import { StyleSheet, View } from 'react-native';
import { colors, radii, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, formatDayTime, formatDeadline, formatKm, formatSeat, initials } from '@/lib/format';
import { confirmedCount } from '@/lib/mock';
import type { Match } from '@/lib/types';
import { useAuthState } from '@/lib/auth';
import { Card } from './Card';
import { AvatarStack } from './Avatar';
import { Icon } from './Icon';
import { ProgressBar } from './ProgressBar';
import { StatusChip } from './Chip';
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
  const shortName = match.pitch.name.replace(' Halı Saha', '');
  const title = match.womenOnly ? `${shortName} · ${tr.explore.womenOnly}` : `${shortName} · ${FORMAT_LABEL[match.format]}`;
  // Private matches never show in Keşfet, only in Maçlarım and via their link: say so on the card.
  const fullTitle = match.isPrivate ? `${title} · ${tr.create.privateMatch}` : title;
  const meta = [tr.explore.closes(formatDeadline(match.joinDeadline)), formatKm(match.pitch.distanceKm), match.pitch.isPartner ? tr.explore.partner : match.pitch.indoor ? tr.explore.indoor : tr.explore.outdoor].join(' · ');

  return (
    <Card onPress={onPress} accessibilityLabel={`${formatDayTime(match.startsAt)}, ${fullTitle}`} style={{ gap: space.md }}>
      <View style={styles.top}>
        <View style={{ flex: 1, gap: 3 }}>
          <T v="cardTime">{formatDayTime(match.startsAt)}</T>
          <T v="title" style={{ fontSize: 16 }}>{fullTitle}</T>
          {!compact ? (
            <View style={styles.meta}>
              <Icon name="clock" size={13} color={colors.textMuted} />
              <T v="small" numberOfLines={1} style={{ flex: 1 }}>{meta}</T>
            </View>
          ) : null}
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <T v="price">{formatSeat(match.seatPriceKurus)}</T>
          {match.seatPriceKurus ? <T v="small" style={{ fontSize: 12 }}>{tr.explore.cash}</T> : null}
        </View>
      </View>
      <View style={{ gap: 6 }}>
        <View style={styles.between}>
          <T v="smallBold" color={need > 0 ? colors.accent : colors.success}>{need > 0 ? tr.explore.toConfirm(need) : tr.explore.confirmed}</T>
          <T v="small">{count}/{match.capacity}</T>
        </View>
        <ProgressBar value={count / match.capacity} color={need > 0 ? colors.accent : colors.success} />
      </View>
      <View style={styles.between}>
        {match.keeperWanted ? (
          <StatusChip label={tr.explore.keeperWanted} tone="accent" icon={null} />
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <AvatarStack items={match.participants.slice(0, 3).map((p) => initials(p.person.firstName, p.person.lastName))} />
            {count > 3 ? <T v="small">{tr.explore.morePlayers(count - 3)}</T> : null}
          </View>
        )}
        <View style={styles.join}>
          <T v="bodyBold" color={colors.onAccent} style={{ fontSize: 14 }}>{cta}</T>
        </View>
      </View>
    </Card>
  );
}

const styles = themed(() => StyleSheet.create({
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  join: { height: 36, paddingHorizontal: 18, borderRadius: radii.sm, backgroundColor: colors.accent, justifyContent: 'center' },
}));

/** Placeholder with a match card's shape while the first list loads. */
export function MatchCardSkeleton() {
  const bar = (width: number | `${number}%`, height = 14) => <View style={{ width, height, borderRadius: radii.xs, backgroundColor: colors.surface2 }} />;
  return (
    <Card accessibilityLabel={tr.common.loading} style={{ gap: space.md }}>
      {bar(110, 26)}
      {bar('70%')}
      {bar('45%')}
      {bar('100%', 8)}
    </Card>
  );
}
