import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, Icon, OwnerNoPitch, OwnerPitchBar, Screen, StatusChip, T, Loading } from '@/components';
import { colors, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayLabel, formatDayTime, formatTime, FORMAT_LABEL } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { useOwnerPitch, useOwnerWeek, type OwnerMatchRow } from '@/lib/owner';

/** Owner mode → Bugün: this week's matches at my pitch, per day; tap one for players and "Geldi". */
export default function OwnerToday() {
  const router = useRouter();
  const loc = useMyLocation();
  const { pitches, pitch, loading, isError, refetch } = useOwnerPitch(loc);
  const { data: week, isError: weekError, refetch: refetchWeek } = useOwnerWeek(pitch?.id);

  if (loading || isError) return <Loading error={isError} onRetry={refetch} />;
  if (!pitch) return <OwnerNoPitch />;
  if (!week) return <Loading error={weekError} onRetry={refetchWeek} />;

  const free = week.slots.filter((s) => !s.matchId && s.startsAt > new Date()).length;
  const days = [...new Set(week.matches.map((m) => formatDayLabel(m.startsAt)))];

  return (
    <Screen backdrop="lines" bottomSpace={sizes.tabBar} style={{ gap: 14 }}>
      <OwnerPitchBar title={tr.ownerMode.todayTitle} pitches={pitches} pitch={pitch} />
      {week.isPartner ? (
        <Card onPress={() => router.navigate('/hours')} accessibilityLabel={tr.ownerMode.freeHours(free)}
          style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}>
          <Icon name="clock" size={20} color={colors.gold} />
          <T v="bodyBold" style={{ flex: 1 }}>{tr.ownerMode.freeHours(free)}</T>
          <Icon name="chevron" size={18} color={colors.textMuted} />
        </Card>
      ) : null}
      <Button small variant="secondary" icon="plus" label={tr.ownerMode.hostHere} onPress={() => router.push('/create')} />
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
        <StatusChip label={status} tone={m.status === 'confirmed' ? 'success' : m.status === 'open' ? 'muted' : 'accent'} icon={null} />
      </View>
      <T v="small">{[kind(m), FORMAT_LABEL[m.format], tr.ownerMode.seats(m.seats, m.capacity, m.minPlayers), m.organizer?.name].filter(Boolean).join(' · ')}</T>
      {m.status === 'open' && m.fillBy ? <T v="small" color={colors.gold}>{tr.ownerMode.fillBy(formatDayTime(m.fillBy))}</T> : null}
    </Card>
  );
}
