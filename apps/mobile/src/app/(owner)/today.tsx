import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, Icon, IconButton, OwnerNoPitch, OwnerPendingBanner, OwnerPitchBar, ProgressBar, Screen, StatusChip, T, Loading } from '@/components';
import { colors, sizes, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { dayOffsetOf, formatDate, formatDayChip, formatDayLabel, formatDayTime, formatLongDate, formatTime, formatTRY, istanbulDateAt, FORMAT_LABEL } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { useOwnerPitch, useOwnerWeek, usePublishedNotice, type OwnerMatchRow } from '@/lib/owner';

const DAYS = [0, 1, 2, 3, 4, 5, 6];

/**
 * Owner mode → Maçlar (10n): this week's numbers (opens Rapor), a day picker with each day's match
 * count, and that day's matches at my pitch; tap one for players and "Geldi". "Maç kur" / "Maç ekle" under the
 * day opens Elle kur on that day; the centre "AI ile maç kur" button takes many at once.
 */
export default function OwnerMatches() {
  const router = useRouter();
  const loc = useMyLocation();
  const { pitches, pitch, pending, loading, isError, refetch } = useOwnerPitch(loc);
  const { data: week, isError: weekError, refetch: refetchWeek } = useOwnerWeek(pitch?.id);
  const { notice, dismiss } = usePublishedNotice();
  const [day, setDay] = useState(0);

  if (loading || isError) return <Loading error={isError} onRetry={refetch} />;
  if (!pitch) return <OwnerNoPitch />;
  if (!week) return <Loading error={weekError} onRetry={() => { refetch(); refetchWeek(); }} />;

  const onDay = (d: number) => week.matches.filter((m) => dayOffsetOf(m.startsAt) === d);
  const players = week.matches.reduce((n, m) => n + m.seats, 0);
  const revenue = week.matches.filter((m) => m.status === 'confirmed' || m.status === 'played').reduce((n, m) => n + m.pitchPriceKurus, 0);
  const today = onDay(day);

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
      {/* Rapor needs an approved claim (owner_report). */}
      <Card onPress={pending ? undefined : () => router.push('/owner-report')} accessibilityLabel={pending ? undefined : tr.ownerMode.week.reportA11y}
        style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={styles.week}>
          <Stat value={String(week.matches.length)} label={tr.ownerMode.week.matches} color={colors.gold} />
          <Stat value={String(players)} label={tr.ownerMode.week.players} />
          <Stat value={formatTRY(revenue)} label={tr.ownerMode.week.revenue} />
        </View>
        {pending ? null : (
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <T v="smallBold" color={colors.gold}>{tr.ownerMode.week.report}</T>
            <Icon name="chevron" size={16} color={colors.gold} />
          </View>
        )}
      </Card>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 6 }}>
        {DAYS.map((d) => {
          const chip = formatDayChip(d);
          const on = d === day;
          const n = onDay(d).length;
          return (
            <Pressable key={d} accessibilityRole="button" accessibilityState={{ selected: on }}
              accessibilityLabel={`${formatDayLabel(istanbulDateAt(d, 12))}, ${formatDate(istanbulDateAt(d, 12))}, ${tr.ownerMode.dayCount(n)}`}
              onPress={() => setDay(d)} style={[styles.day, on && styles.dayOn]}>
              <T v="smallBold" color={on ? colors.onAccent : colors.text}>{chip.day}</T>
              <T v="condensed" color={on ? colors.onAccent : colors.text} style={{ fontSize: 22, lineHeight: 24 }}>{chip.date}</T>
              <T v="tab" color={on ? colors.onAccent : colors.textMuted}>{tr.ownerMode.dayCount(n)}</T>
            </Pressable>
          );
        })}
      </ScrollView>
      <T v="kicker">{tr.ownerMode.dayTitle(formatLongDate(istanbulDateAt(day, 12)), today.length)}</T>
      {today.length === 0 ? <T v="muted">{tr.ownerMode.noMatches}</T>
        : today.map((m) => <MatchRow key={m.id} m={m} onPress={() => router.push(`/owner-match/${m.id}`)} />)}
      <Button variant={today.length ? 'secondary' : 'primary'} small={today.length > 0} icon="plus"
        label={today.length ? tr.ownerMode.addMatch : tr.ownerMode.newMatch}
        onPress={() => router.push({ pathname: '/owner-create', params: { day: String(day) } })} />
    </Screen>
  );
}

function Stat({ value, label, color }: { value: string; label: string; color?: string }) {
  return (
    <View style={{ flex: 1 }}>
      <T v="condensed" color={color} numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 24, lineHeight: 28 }}>{value}</T>
      <T v="small">{label}</T>
    </View>
  );
}

function kind(m: OwnerMatchRow) {
  return m.ownerHosted ? tr.ownerMode.ownerHosted : m.kadroBende ? tr.ownerMode.kadroBende : m.bookedHour ? tr.ownerMode.booked : tr.ownerMode.callPath;
}

function MatchRow({ m, onPress }: { m: OwnerMatchRow; onPress: () => void }) {
  const status = tr.ownerMode.status[m.status] ?? m.status;
  const done = m.status === 'confirmed' || m.status === 'played';
  const seat = m.seatPriceKurus > 0 ? tr.ownerMode.ai.perSeat(formatTRY(m.seatPriceKurus)) : null;
  return (
    <Card onPress={onPress} accessibilityLabel={[formatTime(m.startsAt), m.field, FORMAT_LABEL[m.format], status, kind(m), m.organizer?.name].filter(Boolean).join(', ')} style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <T v="condensed" style={{ fontSize: 22, lineHeight: 26 }}>{formatTime(m.startsAt)}</T>
        <T v="bodySemi" style={{ flex: 1 }} numberOfLines={1}>{[m.field, FORMAT_LABEL[m.format]].filter(Boolean).join(' · ')}</T>
        <StatusChip label={status} tone={done ? 'success' : m.status === 'open' ? 'muted' : 'accent'} icon={m.status === 'draft' ? 'clock' : null} />
      </View>
      <ProgressBar value={m.capacity ? m.seats / m.capacity : 0} color={done ? colors.success : colors.gold} />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <T v="small" style={{ flex: 1 }}>{[tr.ownerMode.seats(m.seats, m.capacity, m.minPlayers), m.ownerHosted ? null : kind(m), m.organizer?.name].filter(Boolean).join(' · ')}</T>
        {seat ? <T v="small">{seat}</T> : null}
      </View>
      {m.status === 'open' && m.fillBy ? <T v="small" color={colors.gold}>{tr.ownerMode.fillBy(formatDayTime(m.fillBy))}</T> : null}
    </Card>
  );
}

const styles = themed(() => StyleSheet.create({
  week: { flex: 1, flexDirection: 'row', gap: space.sm },
  day: { width: 58, height: 64, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.panel },
  dayOn: { backgroundColor: colors.goldFillB, borderColor: colors.goldFillB },
}));
