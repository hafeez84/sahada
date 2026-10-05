import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Avatar, Button, Card, FavoriteButton, Header, Icon, IconButton, InfoRow, ProgressBar, Screen, StatusChip, StickyBottomBar, T, Loading } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, formatDayLabel, formatDayTime, formatDuration, formatKm, formatTime, formatTRY, initials, publicName } from '@/lib/format';
import { confirmedCount } from '@/lib/mock';
import { useMyLocation } from '@/lib/location';
import { useFavoritePitches, useMatch, useToggleFavoritePitch } from '@/lib/queries';
import { useAuthState } from '@/lib/auth';

export default function MatchDetail() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loc = useMyLocation();
  const auth = useAuthState();
  const { data: m, isError, refetch } = useMatch(id, loc);
  const { data: favs = [] } = useFavoritePitches(loc);
  const toggleFav = useToggleFavoritePitch();
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);

  if (!m) return <Loading error={isError} onRetry={refetch} />;

  const myId = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.id : undefined;
  const count = confirmedCount(m);
  const need = Math.max(0, m.minPlayers - count);
  const iAmIn = m.participants.some((p) => p.person.id === myId);
  const iOrganize = m.organizer.id === myId;
  const shown = m.participants.slice(0, 7);
  const extra = count - shown.length;
  const empties = m.capacity - count;
  const isFav = favs.some((f) => f.id === m.pitch.id);
  const inChat = (iAmIn || iOrganize) && m.status !== 'cancelled';

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={110}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.match.detailTitle} right={<IconButton icon="share" label={tr.common.share} />} />
        <View style={{ gap: 6 }}>
          <T v="h1" style={{ fontSize: 40, lineHeight: 42 }}>{formatDayLabel(m.startsAt)} · {formatTime(m.startsAt)}–{formatTime(m.endsAt)}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <T v="titleLg" style={{ fontSize: 20, flex: 1 }}>{m.pitch.name}</T>
            <FavoriteButton on={isFav} label={isFav ? tr.favorites.fav(m.pitch.name) : tr.favorites.notFav(m.pitch.name)}
              onPress={() => toggleFav.mutate({ pitchId: m.pitch.id, on: !isFav })} />
          </View>
          <InfoRow icon="pin"><T v="small" style={{ fontSize: 14 }}>{m.pitch.district}, {m.pitch.city} · {formatKm(m.pitch.distanceKm)}</T></InfoRow>
          <View style={{ flexDirection: 'row', gap: space.sm, marginTop: space.xs, flexWrap: 'wrap' }}>
            <StatusChip tone="light" icon={null} label={FORMAT_LABEL[m.format]} />
            {m.fieldLabel ? <StatusChip tone="light" icon={null} label={m.fieldLabel} /> : null}
            <StatusChip tone="light" icon={null} label={m.pitch.indoor ? tr.explore.indoor : tr.explore.outdoor} />
            {m.pitch.isPartner ? <StatusChip label={tr.match.autoBooking} /> : null}
            {m.pitch.isPublic ? <StatusChip tone="light" icon={null} label={tr.create.publicFree} /> : null}
            {m.pitch.ratingCount ? <StatusChip tone="accent" icon={null} label={tr.match.pitchRating(m.pitch.ratingAvg!.toFixed(1).replace('.', ','), m.pitch.ratingCount)} /> : null}
            {m.pitch.verified === false ? <StatusChip tone="muted" icon={null} label={tr.create.unverified} /> : null}
          </View>
          <T v="small" color={colors.textMuted} style={{ textDecorationLine: 'underline' }} accessibilityRole="button" onPress={() => router.push(`/report-pitch/${m.pitch.id}`)}>{tr.reportPitch.link}</T>
        </View>
        {m.canLeaveFree && m.previousStartsAt ? (
          <Card highlight>
            <InfoRow icon="clock" color={colors.accent}><T v="bodyBold">{tr.match.rescheduledTitle}</T></InfoRow>
            <T v="small">{tr.match.rescheduledBody(formatDayTime(m.previousStartsAt), formatDayTime(m.startsAt), formatDayTime(m.joinDeadline))}</T>
            <Button small variant="outlineAccent" label={tr.match.leaveFree} onPress={() => router.push(`/match/${m.id}/cancel`)} />
          </Card>
        ) : null}
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <T v="bigNumber">{count}<T v="priceLg" color={colors.textMuted}>/{m.capacity}</T></T>
            <View style={{ alignItems: 'flex-end' }}>
              <T v="small">{tr.match.toConfirm}</T>
              <T v="title" style={{ fontSize: 18 }}>{tr.match.morePeople(need)}</T>
            </View>
          </View>
          <ProgressBar value={count / m.capacity} height={8} markerAt={m.minPlayers / m.capacity} />
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="small">{tr.match.confirmsAt(m.minPlayers)}</T>
            <T v="small">{tr.match.seatsLeft(empties)}</T>
          </View>
          <InfoRow icon="clock" color={colors.text}><T v="bodySemi" style={{ fontSize: 14 }}>{tr.match.deadline(formatTime(m.joinDeadline), formatDuration(m.joinDeadline.getTime() - now))}</T></InfoRow>
          <InfoRow icon="info"><T v="small">{tr.match.noFeeNote}</T></InfoRow>
        </Card>
        <View style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <T v="title">{tr.match.players}</T>
            <T v="small">{count}/{m.capacity}</T>
          </View>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 10 }}>
            {shown.map((p, i) => (
              <View key={p.person.id} style={{ width: '16.66%', alignItems: 'center', gap: 4 }}>
                <Avatar text={initials(p.person.firstName, p.person.lastName)} size={44} tone={p.isOrganizer ? 'accent' : i} />
                <T v="small" style={{ fontSize: 11 }}>{p.person.firstName}</T>
              </View>
            ))}
            {extra > 0 ? (
              <View style={{ width: '16.66%', alignItems: 'center', gap: 4 }}>
                <Avatar text={`+${extra}`} size={44} tone={1} />
                <T v="small" style={{ fontSize: 11 }}>{tr.common.others}</T>
              </View>
            ) : null}
            {Array.from({ length: Math.min(empties, 4) }, (_, i) => (
              <View key={`e${i}`} style={{ width: '16.66%', alignItems: 'center', gap: 4 }}>
                <Avatar empty emptyAccent={i === 0} size={44} />
                <T v="small" style={{ fontSize: 11 }}>{tr.common.empty}</T>
              </View>
            ))}
          </View>
        </View>
        {inChat ? <Button variant="secondary" icon="chat" label={tr.chat.open} onPress={() => router.push(`/match/${m.id}/chat`)} /> : null}
        <Card style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}>
          <Avatar text={initials(m.organizer.firstName, m.organizer.lastName)} size={40} tone="accent" />
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <T v="bodyBold">{publicName(m.organizer.firstName, m.organizer.lastName)}</T>
              {m.organizer.trusted ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Icon name="shield" size={14} color={colors.success} />
                  <T v="smallBold" color={colors.success} style={{ fontSize: 12 }}>{tr.match.trustedOrganizer}</T>
                </View>
              ) : null}
            </View>
            <T v="small">{m.organizer.hostedCount > 0 ? tr.match.organizerStats(m.organizer.hostedCount, m.organizer.attendancePct) : tr.match.organizerNew}</T>
          </View>
        </Card>
      </Screen>
      <StickyBottomBar row>
        <View style={{ flex: 1, justifyContent: 'center' }}>
          <T v="priceLg" numberOfLines={1} adjustsFontSizeToFit>{tr.match.freeNow}</T>
          <T v="small" style={{ fontSize: 12 }}>{m.seatPriceKurus ? tr.match.cashAtPitch(formatTRY(m.seatPriceKurus)) : tr.match.freePitch}</T>
        </View>
        {m.status === 'cancelled' || m.status === 'played' || m.status === 'disputed' ? (
          <T v="bodyBold" color={colors.textMuted}>{m.status === 'cancelled' ? tr.myMatches.cancelledStatus : m.status === 'played' ? tr.myMatches.playedStatus : tr.myMatches.disputedStatus}</T>
        ) : iOrganize ? (
          <Button label={tr.manage.title} onPress={() => router.push(`/match/${m.id}/manage`)} style={{ paddingHorizontal: 28 }} />
        ) : iAmIn ? (
          <Button variant="secondary" label={tr.myMatches.leave} onPress={() => router.push(`/match/${m.id}/cancel`)} style={{ paddingHorizontal: 20 }} />
        ) : (
          <Button label={tr.match.reserve} onPress={() => router.push(`/match/${m.id}/checkout`)} style={{ paddingHorizontal: 28 }} />
        )}
      </StickyBottomBar>
    </View>
  );
}
