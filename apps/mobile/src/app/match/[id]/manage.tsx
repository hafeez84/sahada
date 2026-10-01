import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Avatar, Button, Card, Header, Icon, ProgressBar, Screen, StatusChip, T, Loading } from '@/components';
import { confirmedCount } from '@/lib/mock';
import { colors, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayTime, formatTRY, initials, publicName } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { useCheckinCode, useMatch, useOrganizerCancelMatch, useSetCashCollected } from '@/lib/queries';
import { useAuthState } from '@/lib/auth';

export default function OrganizerManage() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loc = useMyLocation();
  const auth = useAuthState();
  const { data: m } = useMatch(id, loc);
  const { data: checkinCode } = useCheckinCode(id);
  const setCashCollected = useSetCashCollected();
  const organizerCancelMatch = useOrganizerCancelMatch();
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  if (!m) return <Loading />;

  const myId = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.id : undefined;
  const secsLeft = checkinCode ? Math.max(0, Math.round((checkinCode.expiresAt.getTime() - now) / 1000)) : 60;
  const paid = m.participants.filter((p) => p.cashCollected).length;
  const players = m.participants;
  const live = m.status === 'open' || m.status === 'booking' || m.status === 'confirmed';
  const chip =
    m.status === 'open' ? <StatusChip tone="accent" icon={null} label={tr.myMatches.collecting(confirmedCount(m), m.capacity)} />
    : m.status === 'booking' ? <StatusChip tone="light" icon="users" label={tr.manage.bookingNeeded} />
    : m.status === 'confirmed' ? <StatusChip label={tr.myMatches.confirmed} />
    : <StatusChip tone="muted" icon={null} label={m.status === 'played' ? tr.myMatches.playedStatus : m.status === 'cancelled' ? tr.myMatches.cancelledStatus : tr.myMatches.disputedStatus} />;

  return (
    <Screen style={{ gap: 12 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.manage.title} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        {chip}
        <T v="bodySemi">{[m.pitch.name.replace(' Halı Saha', ''), m.fieldLabel, formatDayTime(m.startsAt)].filter(Boolean).join(' · ')}</T>
      </View>
      {m.status === 'booking' ? <Button label={tr.manage.bookingNeeded} onPress={() => router.push(`/match/${m.id}/booking`)} /> : null}
      {live ? (
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 }}>
        <View style={{ padding: 6, borderRadius: radii.md, backgroundColor: colors.qrLight }}>
          <QRCode value={checkinCode?.code ?? m.id} size={120} color={colors.qrDark} backgroundColor={colors.qrLight} />
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <T v="bodyBold" style={{ fontSize: 16 }}>{tr.manage.code}</T>
          <T v="small">{tr.manage.codeBody}</T>
          {checkinCode ? <T v="bodyBold" style={{ fontSize: 20, letterSpacing: 3 }} accessibilityLabel={tr.manage.codeA11y(checkinCode.code)}>{checkinCode.code}</T> : null}
          <T v="smallBold" color={colors.accent}>{tr.manage.refreshIn(`0:${String(secsLeft).padStart(2, '0')}`)}</T>
        </View>
      </Card>
      ) : null}
      {m.pitchPriceKurus ? (
      <Card style={{ gap: space.sm, paddingVertical: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T v="bodyBold" style={{ fontSize: 14 }}>{tr.manage.pitchFee}</T>
          <T v="small" style={{ fontSize: 13 }}>{tr.manage.cashCount(paid, players.length, formatTRY(paid * m.seatPriceKurus), formatTRY(m.pitchPriceKurus))}</T>
        </View>
        <ProgressBar value={players.length ? paid / players.length : 0} color={colors.success} />
      </Card>
      ) : null}
      <View>
        {players.map((p, i) => {
          const name = `${publicName(p.person.firstName, p.person.lastName)}${p.person.id === myId ? ` ${tr.manage.you}` : ''}`;
          const took = !!p.cashCollected;
          return (
            <View key={p.person.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.divider }}>
              <Avatar text={initials(p.person.firstName, p.person.lastName)} size={34} tone={i} />
              <T v="bodySemi" style={{ flex: 1 }} numberOfLines={1}>{name}</T>
              {p.status === 'checked_in' ? <StatusChip label={tr.manage.arrived} /> : <T v="small">{tr.manage.waiting}</T>}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: took }}
                disabled={!p.id}
                onPress={() => p.id && setCashCollected.mutate({ participantId: p.id, matchId: m.id, value: !took })}
                style={{ height: 32, paddingHorizontal: 10, borderRadius: 16, borderWidth: 1, borderColor: took ? colors.success : colors.borderStrong, justifyContent: 'center' }}
              >
                <T v="smallBold" color={took ? colors.success : colors.text} style={{ fontSize: 12 }}>{took ? tr.manage.cashTaken : tr.manage.takeCash}</T>
              </Pressable>
              {!p.isOrganizer && p.status !== 'checked_in' ? (
                <Pressable accessibilityRole="button" accessibilityLabel={tr.manage.options(name)} hitSlop={8} onPress={() => router.push(`/report/${p.person.id}`)}>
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
  );
}
