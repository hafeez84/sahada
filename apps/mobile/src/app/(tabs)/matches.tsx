import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Card, ErrorState, Icon, MatchCardSkeleton, Screen, Segmented, StatusChip, T } from '@/components';
import { colors, space, sizes } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, formatDayTime, formatTRY } from '@/lib/format';
import { confirmedCount } from '@/lib/mock';
import { useMyLocation } from '@/lib/location';
import { useMyMatches } from '@/lib/queries';
import { useAuthState } from '@/lib/auth';
import type { Match } from '@/lib/types';

const PAST_STATUS: Partial<Record<Match['status'], string>> = {
  played: tr.myMatches.playedStatus, cancelled: tr.myMatches.cancelledStatus, disputed: tr.myMatches.disputedStatus,
};

export default function MyMatches() {
  const router = useRouter();
  const loc = useMyLocation();
  const auth = useAuthState();
  const [tab, setTab] = useState(0);
  const upcoming = tab === 0;
  const { data: myMatches = [], isError, isPending, refetch } = useMyMatches(loc, upcoming);
  const myId = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.id : undefined;
  const short = (n: string) => n.replace(' Halı Saha', '');

  const upcomingCard = (m: Match) => {
    const amOrganizer = m.organizer.id === myId;
    const count = confirmedCount(m);
    if (m.status === 'booking' && amOrganizer) {
      return (
        <Card key={m.id} onPress={() => router.push(`/match/${m.id}/booking`)} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T v="price" style={{ textTransform: 'uppercase' }}>{formatDayTime(m.startsAt)}</T>
            <StatusChip tone="light" icon="users" label={tr.myMatches.youOrganize} />
          </View>
          <T v="bodySemi">{short(m.pitch.name)} · {FORMAT_LABEL[m.format]}</T>
          <T v="small">{count}/{m.capacity}</T>
        </Card>
      );
    }
    if (m.status === 'confirmed') {
      return (
        <Card key={m.id} style={{ gap: 8 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T v="price" style={{ textTransform: 'uppercase' }}>{formatDayTime(m.startsAt)}</T>
            <StatusChip label={tr.myMatches.confirmed} />
          </View>
          <T v="bodySemi">{short(m.pitch.name)} · {FORMAT_LABEL[m.format]}</T>
          <T v="small">{tr.myMatches.checkinOpens}</T>
          <View style={{ flexDirection: 'row', gap: space.lg, marginTop: space.xs }}>
            <T v="bodyBold" color={colors.accent} style={{ fontSize: 14 }} onPress={() => router.push(`/match/${m.id}/checkin`)} accessibilityRole="link">{tr.myMatches.matchDay}</T>
            {amOrganizer
              ? <T v="bodySemi" color={colors.textMuted} style={{ fontSize: 14 }} onPress={() => router.push(`/match/${m.id}/manage`)} accessibilityRole="link">{tr.manage.title}</T>
              : <T v="bodySemi" color={colors.textMuted} style={{ fontSize: 14 }} onPress={() => router.push(`/match/${m.id}/cancel`)} accessibilityRole="link">{tr.myMatches.leave}</T>}
          </View>
        </Card>
      );
    }
    return (
      <Card key={m.id} onPress={() => router.push(`/match/${m.id}`)} style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T v="price" style={{ textTransform: 'uppercase' }}>{formatDayTime(m.startsAt)}</T>
          <StatusChip tone="accent" icon={null} label={tr.myMatches.collecting(count, m.capacity)} />
        </View>
        <T v="bodySemi">{short(m.pitch.name)} · {FORMAT_LABEL[m.format]}</T>
        <T v="small">{m.seatPriceKurus ? tr.myMatches.cashOnly(formatTRY(m.seatPriceKurus)) : tr.match.freePitch}</T>
      </Card>
    );
  };

  const pastCard = (m: Match) => (
    <Card key={m.id} dashed onPress={m.status === 'played' ? () => router.push(`/match/${m.id}/rate`) : undefined} style={{ flexDirection: 'row', alignItems: 'center' }}>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="bodySemi" color={colors.textMuted}>{short(m.pitch.name)} · {formatDayTime(m.startsAt)}</T>
        <T v="small">{PAST_STATUS[m.status]}</T>
      </View>
      <Icon name={m.status === 'played' ? 'check' : 'refund'} size={20} color={colors.textMuted} />
    </Card>
  );

  return (
    <Screen bottomSpace={sizes.tabBar} style={{ gap: 12 }}>
      <T v="h1" style={{ marginTop: space.md }}>{tr.myMatches.title}</T>
      <Segmented items={[tr.myMatches.upcoming, tr.myMatches.past]} value={tab} onChange={setTab} />
      {isPending ? [0, 1].map((i) => <MatchCardSkeleton key={i} />) : myMatches.length === 0 && isError ? <ErrorState onRetry={refetch} /> : myMatches.length === 0 ? (
        <T v="muted" style={{ marginTop: space.lg, textAlign: 'center' }}>{upcoming ? tr.myMatches.emptyUpcoming : tr.myMatches.emptyPast}</T>
      ) : upcoming ? (
        myMatches.map(upcomingCard)
      ) : (
        <>
          <T v="label" style={{ marginTop: space.xs }}>{tr.myMatches.lastWeek}</T>
          {myMatches.map(pastCard)}
        </>
      )}
    </Screen>
  );
}
