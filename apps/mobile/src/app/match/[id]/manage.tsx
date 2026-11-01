import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AngledBox, Avatar, Button, Card, Chip, ChipRow, Header, Icon, IconButton, InviteSheet, ProgressBar, Screen, Sheet, showToast, StatusChip, T, Loading, playerMeta } from '@/components';
import { confirmedCount } from '@/lib/mock';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayLabel, formatDayTime, formatLongDate, formatTRY, initials, istanbulDateAt, publicName, timeRange } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { useMarkArrival, useMatch, useMatchPhones, useOrganizerCancelMatch, useRemoveParticipant, useRescheduleMatch, useSetCashCollected, useSetTeam } from '@/lib/queries';
import { useAuthState } from '@/lib/auth';

export default function OrganizerManage() {
  const router = useRouter();
  // changeTime=1: opened from the booking screen's "Saha dolu mu? Yeni saat öner".
  const { id, changeTime } = useLocalSearchParams<{ id: string; changeTime?: string }>();
  const loc = useMyLocation();
  const auth = useAuthState();
  const { data: m, isError, refetch } = useMatch(id, loc);
  // Only the organizer gets these (match_phones, 0037): call a player who is late or missing.
  const { data: phones } = useMatchPhones(id, true);
  const setCashCollected = useSetCashCollected();
  const setTeam = useSetTeam();
  const organizerCancelMatch = useOrganizerCancelMatch();
  const markArrival = useMarkArrival();
  const removeParticipant = useRemoveParticipant();
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const [timeSheet, setTimeSheet] = useState(changeTime === '1');
  const [inviting, setInviting] = useState(false);

  if (!m) return <Loading error={isError} onRetry={refetch} />;

  const myId = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.id : undefined;
  const paid = m.participants.filter((p) => p.cashCollected).length;
  const players = m.participants;
  const live = m.status === 'open' || m.status === 'booking' || m.status === 'confirmed';
  // "Geldi" marks: from the check-in window opening (30 min before) until the match ends (0056).
  const canMark = m.status === 'confirmed' && now >= m.startsAt.getTime() - 30 * 60e3 && now <= m.endsAt.getTime();
  const arrivedCount = players.filter((p) => p.status === 'checked_in').length;
  const beforeKickoff = live && now < m.startsAt.getTime();
  const chip =
    m.status === 'open' ? <StatusChip tone="accent" icon={null} label={tr.myMatches.collecting(confirmedCount(m), m.capacity)} />
    : m.status === 'booking' ? <StatusChip tone="light" icon="users" label={tr.manage.bookingNeeded} />
    : m.status === 'confirmed' ? <StatusChip label={tr.myMatches.confirmed} />
    : <StatusChip tone="muted" icon={null} label={m.status === 'played' ? tr.myMatches.playedStatus : m.status === 'cancelled' ? tr.myMatches.cancelledStatus : tr.myMatches.disputedStatus} />;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
    <Screen style={{ gap: 12 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.manage.title} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {chip}
        <T v="bodySemi" style={{ flex: 1 }}>{[m.pitch.name.replace(' Halı Saha', ''), m.fieldLabel, formatDayTime(m.startsAt)].filter(Boolean).join(' · ')}</T>
        {/* Public pitches have no phone. */}
        {m.pitch.phone ? <IconButton icon="phone" label={tr.admin.callPitch} onPress={() => Linking.openURL(`tel:${m.pitch.phone}`)} /> : null}
      </View>
      {m.status === 'confirmed' ? (
      <Card style={{ gap: space.sm, paddingVertical: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T v="kicker" color={colors.gold}>{tr.manage.arrivals}</T>
          <T v="kicker" color={colors.success}>{tr.checkin.arrivedOf(arrivedCount, players.length)}</T>
        </View>
        <ProgressBar value={players.length ? arrivedCount / players.length : 0} color={colors.success} />
        <T v="small">{canMark ? tr.manage.arrivalsBody : tr.checkin.closedHint}</T>
      </Card>
      ) : null}
      {m.status === 'booking' ? <Button label={tr.manage.bookingNeeded} onPress={() => router.push(`/match/${m.id}/booking`)} /> : null}
      {m.status === 'open' || m.status === 'booking' ? <Button variant="secondary" label={tr.manage.changeTime} onPress={() => setTimeSheet(true)} /> : null}
      {m.status !== 'cancelled' ? <Button variant="secondary" icon="chat" label={tr.chat.open} onPress={() => router.push(`/match/${m.id}/chat`)} /> : null}
      {m.pitchPriceKurus ? (
      <Card style={{ gap: space.sm, paddingVertical: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T v="kicker" color={colors.text}>{tr.manage.pitchFee}</T>
          <T v="small" style={{ fontSize: 13 }}>{tr.manage.cashCount(paid, players.length, formatTRY(paid * m.seatPriceKurus), formatTRY(m.pitchPriceKurus))}</T>
        </View>
        <ProgressBar value={players.length ? paid / players.length : 0} color={colors.success} />
      </Card>
      ) : null}
      <T v="kicker" style={{ marginTop: space.xs }}>{tr.match.squad(confirmedCount(m), m.capacity)}</T>
      {/* A pitch's own match has no organizer seat, so the list can start empty. */}
      {players.length === 0 && live ? (
        <View style={{ gap: space.sm }}>
          <T v="muted">{tr.manage.noPlayers}</T>
          <Button icon="users" label={tr.invite.button} onPress={() => setInviting(true)} />
        </View>
      ) : null}
      <View>
        {players.map((p, i) => {
          const meta = playerMeta(p.person);
          const name = `${publicName(p.person.firstName, p.person.lastName)}${p.person.id === myId ? ` ${tr.manage.you}` : ''}`;
          const other = p.team === 2 ? 1 : 2;
          // Row menu: move to the other side, or report (blocking lives on the report screen).
          const plainName = publicName(p.person.firstName, p.person.lastName);
          const confirmRemove = () => Alert.alert(tr.manage.removeTitle(plainName), tr.manage.removeBody, [
            { text: tr.common.cancel, style: 'cancel' },
            { text: tr.manage.removeConfirm, style: 'destructive', onPress: () => p.id && removeParticipant.mutate({ participantId: p.id, matchId: m.id }, { onError: (e) => Alert.alert(tr.manage.removeErrors[e.message] ?? tr.manage.removeFailed) }) },
          ]);
          const openMenu = () => Alert.alert(name, undefined, [
            ...(p.id && !p.bench ? [{ text: tr.match.switchTeam(tr.match.teams[other - 1]), onPress: () => setTeam.mutate({ participantId: p.id!, matchId: m.id, team: other },
              { onError: (e) => Alert.alert(tr.manage.teamErrors[e.message] ?? tr.manage.teamErrors.generic) }) }] : []),
            ...(p.id && beforeKickoff ? [{ text: tr.manage.remove, style: 'destructive' as const, onPress: confirmRemove }] : []),
            { text: tr.manage.report, onPress: () => router.push(`/report/${p.person.id}`) },
            { text: tr.common.cancel, style: 'cancel' as const },
          ]);
          const took = !!p.cashCollected;
          const arrived = p.status === 'checked_in';
          // Anyone under 70% show-up or 3.0 fair play gets a "Dikkat" before the numbers.
          const low = (p.person.reliabilityPct != null && p.person.reliabilityPct < 70) || (p.person.fairPlayAvg != null && p.person.fairPlayAvg < 3);
          const trust = p.isOrganizer ? null : tr.manage.trust(p.person.reliabilityPct, p.person.fairPlayAvg);
          return (
            <View key={p.person.id} style={{ gap: 6, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.divider }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Avatar text={initials(p.person.firstName, p.person.lastName)} size={34} tone={i} />
                <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={tr.player.openA11y(name)} onPress={() => router.push(`/player/${p.person.id}`)}>
                  <T v="bodySemi" numberOfLines={1}>{name}</T>
                  <T v="small" style={{ fontSize: 12 }} numberOfLines={1}>{[p.bench ? tr.checkout.benchShort : tr.match.teams[(p.team ?? 1) - 1], meta].filter(Boolean).join(' · ')}</T>
                  {trust ? <T v="small" style={{ fontSize: 12 }} color={low ? colors.danger : colors.textMuted} numberOfLines={1}>{low ? `${tr.manage.lowTrust} · ${trust}` : trust}</T> : null}
                </Pressable>
                {!p.isOrganizer && p.status !== 'checked_in' ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={tr.manage.options(name)} hitSlop={13} onPress={openMenu}>
                    <Icon name="more" size={18} color={colors.textMuted} />
                  </Pressable>
                ) : null}
              </View>
              {/* Actions on their own line under the name, so the show-up and fair play line stays readable. */}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 44 }}>
                {/* "Geldi": the organizer marks a player, or takes back their own mark; location check-ins just show. */}
                {canMark && p.id && (!arrived || p.checkinMethod === 'organizer') ? (
                  <Pressable accessibilityRole="button" accessibilityState={{ selected: arrived }} hitSlop={6}
                    accessibilityLabel={arrived ? tr.manage.unmarkA11y(plainName) : tr.manage.markArrivedA11y(plainName)}
                    onPress={() => markArrival.mutate({ participantId: p.id!, matchId: m.id, arrived: !arrived }, { onError: (e) => Alert.alert(tr.manage.arrivalErrors[e.message] ?? tr.manage.arrivalFailed) })}>
                    <AngledBox cut="button" fill={arrived ? colors.successBg : 'transparent'} stroke={arrived ? colors.success : colors.borderStrong} style={{ height: 32, paddingHorizontal: 12, justifyContent: 'center', flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      {arrived ? <Icon name="check" size={14} color={colors.success} /> : null}
                      <T v="chip" color={arrived ? colors.success : colors.text} style={{ fontSize: 13 }}>{arrived ? tr.manage.arrived : tr.manage.markArrived}</T>
                    </AngledBox>
                  </Pressable>
                ) : arrived ? <StatusChip label={tr.manage.arrived} /> : <T v="small">{tr.manage.waiting}</T>}
                <View style={{ flex: 1 }} />
                {phones?.[p.person.id] ? (
                  <IconButton icon="phone" label={tr.manage.callA11y(plainName)} onPress={() => Linking.openURL(`tel:${phones[p.person.id]}`)} />
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${plainName}: ${took ? tr.manage.cashTaken : tr.manage.takeCash}`}
                  accessibilityState={{ selected: took }}
                  disabled={!p.id}
                  onPress={() => p.id && setCashCollected.mutate({ participantId: p.id, matchId: m.id, value: !took }, { onError: () => Alert.alert(tr.manage.cashFailed) })}
                  hitSlop={6}
                >
                  <AngledBox cut="button" fill={took ? colors.successBg : 'transparent'} stroke={took ? colors.success : colors.borderStrong} style={{ height: 32, paddingHorizontal: 12, justifyContent: 'center' }}>
                    <T v="chip" color={took ? colors.success : colors.text} style={{ fontSize: 13 }}>{took ? tr.manage.cashTaken : tr.manage.takeCash}</T>
                  </AngledBox>
                </Pressable>
              </View>
            </View>
          );
        })}
      </View>
      {live ? <T
        v="bodySemi"
        color={colors.textMuted}
        style={{ fontSize: 14, textAlign: 'center', textDecorationLine: 'underline', marginTop: space.xs }}
        accessibilityRole="button"
        accessibilityState={{ disabled: organizerCancelMatch.isPending, busy: organizerCancelMatch.isPending }}
        disabled={organizerCancelMatch.isPending}
        onPress={() =>
          // SPEC: cancelling a confirmed match is an organizer strike; say so before they confirm.
          Alert.alert(tr.manage.cancelTitle, m.status === 'confirmed' ? tr.manage.cancelBodyConfirmed : tr.manage.cancelBody, [
            { text: tr.manage.cancelKeep, style: 'cancel' },
            {
              text: tr.manage.cancelMatch,
              style: 'destructive',
              onPress: () => organizerCancelMatch.mutate({ matchId: m.id }, {
                onSuccess: () => { showToast(tr.manage.cancelledToast); router.replace('/matches'); },
                onError: (e) => Alert.alert(tr.manage.cancelErrors[e.message] ?? tr.manage.cancelFailed),
              }),
            },
          ])
        }
      >
        {tr.manage.cancelMatch}
      </T> : null}
    </Screen>
    {inviting ? <InviteSheet match={m} onClose={() => setInviting(false)} /> : null}
    {timeSheet ? <ChangeTimeSheet matchId={m.id} startsAt={m.startsAt} joinDeadline={m.joinDeadline} booking={m.status === 'booking'} onClose={() => setTimeSheet(false)} /> : null}
    </View>
  );
}

const DAYS = Array.from({ length: 14 }, (_, i) => i);
const HOURS = Array.from({ length: 16 }, (_, i) => i + 8);

/** Pick a new day and hour; reschedule_match re-checks lead time and overlaps and notifies players. */
function ChangeTimeSheet({ matchId, startsAt, joinDeadline, booking, onClose }: {
  matchId: string; startsAt: Date; joinDeadline: Date; booking: boolean; onClose: () => void;
}) {
  const reschedule = useRescheduleMatch();
  const insets = useSafeAreaInsets();
  const [day, setDay] = useState<number>();
  const [hour, setHour] = useState<number>();
  const [error, setError] = useState<string | null>(null);
  // Same join lead time as the match has now; while booking, at least 2 h to call the pitch.
  const leadMs = Math.max(startsAt.getTime() - joinDeadline.getTime(), booking ? 2 * 3600e3 : 0);
  const ok = (d: number, h: number) => istanbulDateAt(d, h).getTime() >= Date.now() + leadMs && istanbulDateAt(d, h).getTime() !== startsAt.getTime();
  const days = DAYS.filter((d) => HOURS.some((h) => ok(d, h)));
  const at = day !== undefined && hour !== undefined ? istanbulDateAt(day, hour) : undefined;

  const save = () => {
    if (!at) return;
    setError(null);
    reschedule.mutate({ matchId, startsAt: at }, {
      onSuccess: () => { onClose(); Alert.alert(tr.manage.changeTimeDone); },
      onError: (err: Error) => {
        const key = err.message as keyof typeof tr.manage.timeErrors;
        setError(tr.manage.timeErrors[key] ?? tr.manage.timeErrors.generic);
      },
    });
  };

  return (
    <Sheet onClose={onClose} label={tr.common.close} top={120}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T v="h1Sm" style={{ fontSize: 26, lineHeight: 28 }}>{tr.manage.changeTimeTitle}</T>
        <IconButton icon="x" label={tr.common.close} onPress={onClose} />
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 14, paddingBottom: space.lg }} showsVerticalScrollIndicator={false}>
      <T v="small">{tr.manage.changeTimeNote}</T>
      <T v="kicker">{tr.create.date}</T>
      <ChipRow wrap>
        {days.map((d) => {
          const label = d < 2 ? formatDayLabel(istanbulDateAt(d, 12)) : formatLongDate(istanbulDateAt(d, 12));
          return <Chip key={d} label={label} selected={d === day} onPress={() => { setDay(d); if (hour !== undefined && !ok(d, hour)) setHour(undefined); }} />;
        })}
      </ChipRow>
      {day !== undefined ? (
        <>
          <T v="kicker">{tr.create.time}</T>
          <ChipRow wrap>{HOURS.filter((h) => ok(day, h)).map((h) => <Chip key={h} label={timeRange(h)} selected={h === hour} onPress={() => setHour(h)} />)}</ChipRow>
        </>
      ) : null}
      {error ? <T v="smallBold" color={colors.danger}>{error}</T> : null}
      </ScrollView>
      <View style={{ paddingBottom: insets.bottom + space.md }}>
      <Button label={at ? tr.manage.changeTimeSave(formatDayTime(at)) : tr.manage.changeTimeTitle} disabled={!at} loading={reschedule.isPending} onPress={save} />
      </View>
    </Sheet>
  );
}
