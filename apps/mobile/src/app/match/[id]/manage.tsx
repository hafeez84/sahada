import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AngledBox, Avatar, Button, Card, Chip, ChipRow, Header, Icon, IconButton, ProgressBar, Screen, Sheet, StatusChip, T, Loading, playerMeta } from '@/components';
import { confirmedCount } from '@/lib/mock';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayLabel, formatDayTime, formatLongDate, formatTRY, initials, istanbulDateAt, publicName, timeRange } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { useCheckinCode, useMatch, useMatchPhones, useOrganizerCancelMatch, useRescheduleMatch, useSetCashCollected, useSetTeam } from '@/lib/queries';
import { useAuthState } from '@/lib/auth';

export default function OrganizerManage() {
  const router = useRouter();
  // changeTime=1: opened from the booking screen's "Saha dolu mu? Yeni saat öner".
  const { id, changeTime } = useLocalSearchParams<{ id: string; changeTime?: string }>();
  const loc = useMyLocation();
  const auth = useAuthState();
  const { data: m, isError, refetch } = useMatch(id, loc);
  const { data: checkinCode } = useCheckinCode(id);
  // Only the organizer gets these (match_phones, 0037): call a player who is late or missing.
  const { data: phones } = useMatchPhones(id, true);
  const setCashCollected = useSetCashCollected();
  const setTeam = useSetTeam();
  const organizerCancelMatch = useOrganizerCancelMatch();
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const { width, height } = useWindowDimensions();
  const [timeSheet, setTimeSheet] = useState(changeTime === '1');

  if (!m) return <Loading error={isError} onRetry={refetch} />;

  const myId = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.id : undefined;
  const secsLeft = checkinCode ? Math.max(0, Math.round((checkinCode.expiresAt.getTime() - now) / 1000)) : 60;
  const paid = m.participants.filter((p) => p.cashCollected).length;
  const players = m.participants;
  const live = m.status === 'open' || m.status === 'booking' || m.status === 'confirmed';
  // QR fills the top half: as wide as the card allows, capped so the code and timer still fit.
  const qrSize = Math.min(width - 2 * 20 - 2 * 14 - 2 * 10, height * 0.34);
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
      {live ? (
      <Card style={{ alignItems: 'center', gap: space.sm, padding: 14 }}>
        <T v="kicker" color={colors.gold}>{tr.manage.code}</T>
        <View style={{ padding: 10, backgroundColor: colors.qrLight }}>
          <QRCode value={checkinCode?.code ?? m.id} size={qrSize} color={colors.qrDark} backgroundColor={colors.qrLight} />
        </View>
        {checkinCode ? <T v="h1Sm" color={colors.gold} style={{ letterSpacing: 6, fontSize: 34, lineHeight: 36 }} accessibilityLabel={tr.manage.codeA11y(checkinCode.code)}>{checkinCode.code}</T> : null}
        <T v="smallBold" color={colors.accent}>{tr.manage.refreshIn(`0:${String(secsLeft).padStart(2, '0')}`)}</T>
        <T v="small" style={{ textAlign: 'center' }}>{tr.manage.codeBody}</T>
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
      <View>
        {players.map((p, i) => {
          const meta = playerMeta(p.person);
          const name = `${publicName(p.person.firstName, p.person.lastName)}${p.person.id === myId ? ` ${tr.manage.you}` : ''}`;
          const other = p.team === 2 ? 1 : 2;
          // Row menu: move to the other side, or report (blocking lives on the report screen).
          const openMenu = () => Alert.alert(name, undefined, [
            ...(p.id && !p.bench ? [{ text: tr.match.switchTeam(tr.match.teams[other - 1]), onPress: () => setTeam.mutate({ participantId: p.id!, matchId: m.id, team: other }) }] : []),
            { text: tr.manage.report, onPress: () => router.push(`/report/${p.person.id}`) },
            { text: tr.common.cancel, style: 'cancel' as const },
          ]);
          const took = !!p.cashCollected;
          return (
            <View key={p.person.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.divider }}>
              <Avatar text={initials(p.person.firstName, p.person.lastName)} size={34} tone={i} />
              <Pressable style={{ flex: 1 }} accessibilityRole="button" accessibilityLabel={tr.player.openA11y(name)} onPress={() => router.push(`/player/${p.person.id}`)}>
                <T v="bodySemi" numberOfLines={1}>{name}</T>
                <T v="small" style={{ fontSize: 12 }} numberOfLines={1}>{[p.bench ? tr.checkout.benchShort : tr.match.teams[(p.team ?? 1) - 1], meta].filter(Boolean).join(' · ')}</T>
              </Pressable>
              {p.status === 'checked_in' ? <StatusChip label={tr.manage.arrived} /> : <T v="small">{tr.manage.waiting}</T>}
              {phones?.[p.person.id] ? (
                <IconButton icon="phone" label={tr.manage.callA11y(publicName(p.person.firstName, p.person.lastName))}
                  onPress={() => Linking.openURL(`tel:${phones[p.person.id]}`)} />
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${publicName(p.person.firstName, p.person.lastName)}: ${took ? tr.manage.cashTaken : tr.manage.takeCash}`}
                accessibilityState={{ selected: took }}
                disabled={!p.id}
                onPress={() => p.id && setCashCollected.mutate({ participantId: p.id, matchId: m.id, value: !took })}
                hitSlop={6}
              >
                <AngledBox cut="button" fill={took ? colors.successBg : 'transparent'} stroke={took ? colors.success : colors.borderStrong} style={{ height: 32, paddingHorizontal: 12, justifyContent: 'center' }}>
                  <T v="chip" color={took ? colors.success : colors.text} style={{ fontSize: 13 }}>{took ? tr.manage.cashTaken : tr.manage.takeCash}</T>
                </AngledBox>
              </Pressable>
              {!p.isOrganizer && p.status !== 'checked_in' ? (
                <Pressable accessibilityRole="button" accessibilityLabel={tr.manage.options(name)} hitSlop={13} onPress={openMenu}>
                  <Icon name="more" size={18} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </View>
      {live ? <T
        v="bodySemi"
        color={colors.textMuted}
        style={{ fontSize: 14, textAlign: 'center', textDecorationLine: 'underline', marginTop: space.xs }}
        accessibilityRole="button"
        onPress={() =>
          Alert.alert(tr.manage.cancelTitle, tr.manage.cancelBody, [
            { text: tr.manage.cancelKeep, style: 'cancel' },
            {
              text: tr.manage.cancelMatch,
              style: 'destructive',
              onPress: () => organizerCancelMatch.mutate({ matchId: m.id }, {
                onSuccess: () => router.replace('/matches'),
                onError: () => Alert.alert(tr.manage.cancelFailed),
              }),
            },
          ])
        }
      >
        {tr.manage.cancelMatch}
      </T> : null}
    </Screen>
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
