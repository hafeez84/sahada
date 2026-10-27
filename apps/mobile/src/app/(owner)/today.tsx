import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Card, Icon, IconButton, OwnerNoPitch, OwnerPendingBanner, OwnerPitchBar, Screen, StatTile, StatusChip, T, Loading } from '@/components';
import { colors, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayLabel, formatDayTime, formatTime, FORMAT_LABEL } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { useOwnerPitch, useOwnerWeek, usePublishedNotice, type OwnerMatchRow } from '@/lib/owner';

/** Owner mode → Bugün: this week's matches at my pitch, per day; tap one for players and "Geldi". */
export default function OwnerToday() {
  const router = useRouter();
  const loc = useMyLocation();
  const { pitches, pitch, pending, loading, isError, refetch } = useOwnerPitch(loc);
  const { data: week, isError: weekError, refetch: refetchWeek } = useOwnerWeek(pitch?.id);
  const { notice, dismiss } = usePublishedNotice();

  if (loading || isError) return <Loading error={isError} onRetry={refetch} />;
  if (!pitch) return <OwnerNoPitch />;
  if (!week) return <Loading error={weekError} onRetry={refetchWeek} />;

  const free = week.slots.filter((s) => !s.matchId && s.startsAt > new Date()).length;
  const live = week.matches.filter((m) => m.status !== 'played');
  const players = live.reduce((n, m) => n + m.seats, 0);
  const days = [...new Set(week.matches.map((m) => formatDayLabel(m.startsAt)))];

  return (
    <Screen backdrop="lines" bottomSpace={sizes.tabBar} style={{ gap: 14 }}>
      <OwnerPitchBar title={tr.ownerMode.todayTitle} pitches={pitches} pitch={pitch} />
      {pending ? <OwnerPendingBanner /> : null}
      {notice ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, borderColor: colors.success }}>
          <Icon name="check" size={20} color={colors.success} />
          <T v="body" style={{ flex: 1 }}><T v="bodyBold">{tr.ownerMode.published}</T> {notice.body}</T>
          <IconButton icon="x" label={tr.common.close} onPress={() => dismiss(notice.id)} />
        </Card>
      ) : null}
      <View style={styles.stats}>
        <StatTile value={String(free)} label={tr.ownerMode.stats.hours} color={colors.gold} />
        <StatTile value={String(live.length)} label={tr.ownerMode.stats.matches} color={colors.gold} />
        <StatTile value={String(players)} label={tr.ownerMode.stats.players} />
      </View>
      <Card onPress={() => router.navigate('/hours')} accessibilityLabel={tr.ownerMode.freeHours(free)}
        style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}>
        <Icon name="clock" size={20} color={colors.gold} />
        <T v="bodyBold" style={{ flex: 1 }}>{tr.ownerMode.freeHours(free)}</T>
        <Icon name="chevron" size={18} color={colors.textMuted} />
      </Card>
      {week.matches.length === 0 ? <T v="muted">{tr.ownerMode.noMatches}</T> : days.map((day) => (
        <View key={day} style={{ gap: space.sm }}>
          <T v="kicker">{day}</T>
          {week.matches.filter((m) => formatDayLabel(m.startsAt) === day).map((m) => (
            <MatchRow key={m.id} m={m} onPress={() => router.push(`/owner-match/${m.id}`)} />
          ))}
        </View>
      ))}
    </Screen>
  );
}

function kind(m: OwnerMatchRow) {
  return m.ownerHosted ? tr.ownerMode.ownerHosted : m.kadroBende ? tr.ownerMode.kadroBende : m.bookedHour ? tr.ownerMode.booked : tr.ownerMode.callPath;
}

function MatchRow({ m, onPress }: { m: OwnerMatchRow; onPress: () => void }) {
  const time = `${formatTime(m.startsAt)}–${formatTime(m.endsAt)}`;
  const status = tr.ownerMode.status[m.status] ?? m.status;
  return (
    <Card onPress={onPress} accessibilityLabel={[time, m.field, kind(m), status, m.organizer?.name].filter(Boolean).join(', ')} style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <T v="condensed" style={{ fontSize: 20 }}>{time}</T>
        {m.field ? <T v="bodySemi">{m.field}</T> : null}
        <View style={{ flex: 1 }} />
        <StatusChip label={status} tone={m.status === 'confirmed' ? 'success' : m.status === 'open' ? 'muted' : 'accent'} icon={m.status === 'draft' ? 'clock' : null} />
      </View>
      <T v="small">{[kind(m), FORMAT_LABEL[m.format], tr.ownerMode.seats(m.seats, m.capacity, m.minPlayers), m.organizer?.name].filter(Boolean).join(' · ')}</T>
      {m.status === 'open' && m.fillBy ? <T v="small" color={colors.gold}>{tr.ownerMode.fillBy(formatDayTime(m.fillBy))}</T> : null}
    </Card>
  );
}

const styles = StyleSheet.create({ stats: { flexDirection: 'row', justifyContent: 'space-between' } });
