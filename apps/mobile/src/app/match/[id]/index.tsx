import { useEffect, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AngledBox, Avatar, Button, Card, FavoriteButton, Icon, IconButton, InfoRow, ProgressBar, Screen, StatusChip, StickyBottomBar, T, TeamRoster, Loading } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, formatDayLabel, formatDayTime, formatDuration, formatKm, formatTime, formatTRY, initials, publicName } from '@/lib/format';
import { confirmedCount } from '@/lib/mock';
import { useMyLocation } from '@/lib/location';
import { useFavoritePitches, useMatch, useMatchCards, useSetTeam, useToggleFavoritePitch } from '@/lib/queries';
import { useAuthState } from '@/lib/auth';

export default function MatchDetail() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loc = useMyLocation();
  const auth = useAuthState();
  const { data: m, isError, refetch } = useMatch(id, loc);
  const { data: favs = [] } = useFavoritePitches(loc);
  const toggleFav = useToggleFavoritePitch();
  const setTeam = useSetTeam();
  const { data: cards } = useMatchCards(id);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);

  if (!m) return <Loading error={isError} onRetry={refetch} />;

  const myId = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.id : undefined;
  const count = confirmedCount(m);
  const need = Math.max(0, m.minPlayers - count);
  const iAmIn = m.participants.some((p) => p.person.id === myId);
  const iOrganize = m.organizer.id === myId;
  const empties = m.capacity - count;
  const isFav = favs.some((f) => f.id === m.pitch.id);
  const inChat = (iAmIn || iOrganize) && m.status !== 'cancelled';
  // An owner hosting at their own pitch holds no seat and has no side to pick.
  const iOrganizeOnly = iOrganize && !iAmIn;

  const me = m.participants.find((p) => p.person.id === myId);
  const joinable = ['open', 'booking', 'confirmed'].includes(m.status) && m.startsAt.getTime() > now;
  // Empty slot on a side: join that side (via the confirm screen), or move my own seat there.
  const onSlot = !joinable || iOrganizeOnly ? undefined : (team: 1 | 2) => {
    if (me?.id) setTeam.mutate({ participantId: me.id, matchId: m.id, team });
    else router.push(`/match/${m.id}/checkout?team=${team}`);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen backdrop="night" bottomSpace={120} style={{ gap: 14 }}>
        <View style={styles.top}>
          <IconButton icon="back" label={tr.common.back} onPress={() => (router.canGoBack() ? router.back() : router.replace('/explore'))} />
          <T v="kicker" color={colors.gold} style={{ letterSpacing: 3 }}>{tr.match.lobby}</T>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {inChat ? <IconButton icon="chat" label={tr.chat.open} onPress={() => router.push(`/match/${m.id}/chat`)} /> : null}
            <IconButton icon="share" label={tr.common.share} onPress={() => Share.share({ message: `https://sahada.app/m/${m.shareCode}` })} />
          </View>
        </View>
        <AngledBox cut="panel" gradient={[colors.accentFill, colors.accentFillDeep]} style={styles.hero}>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
              <T v="h1" color={colors.onAccent} style={{ fontSize: 42, lineHeight: 42 }}>{FORMAT_LABEL[m.format]}</T>
              {empties > 0 ? <AngledBox cut="button" fill={colors.onAccent} style={styles.tag}><T v="chip" color={colors.accentFill} style={{ fontSize: 12 }}>{tr.match.spotsLeft(empties)}</T></AngledBox> : null}
              {m.isPrivate ? <AngledBox cut="button" fill={colors.onAccent} style={styles.tag}><T v="chip" color={colors.accentFill} style={{ fontSize: 12 }}>{tr.match.privateBadge}</T></AngledBox> : null}
            </View>
            <T v="kicker" color={colors.onAccent} style={{ fontSize: 15, letterSpacing: 1 }} numberOfLines={2}>
              {`${m.pitch.name.replace(' Halı Saha', '')} · ${formatDayLabel(m.startsAt)} ${formatTime(m.startsAt)}–${formatTime(m.endsAt)}`}
            </T>
          </View>
          <View style={{ alignItems: 'flex-end', paddingRight: space.sm }}>
            <T v="condensed" color={colors.onAccent} style={{ fontSize: 28, lineHeight: 28 }}>{m.seatPriceKurus ? formatTRY(m.seatPriceKurus) : tr.match.freePitch}</T>
            {m.seatPriceKurus ? <T v="label" color={colors.onAccent} style={{ fontSize: 10, lineHeight: 12, letterSpacing: 0.5 }}>{tr.match.perHeadCash}</T> : null}
          </View>
        </AngledBox>
        {m.canLeaveFree && m.previousStartsAt ? (
          <Card highlight>
            <InfoRow icon="clock" color={colors.accent}><T v="bodyBold">{tr.match.rescheduledTitle}</T></InfoRow>
            <T v="small">{tr.match.rescheduledBody(formatDayTime(m.previousStartsAt), formatDayTime(m.startsAt), formatDayTime(m.joinDeadline))}</T>
            <Button small variant="outlineAccent" label={tr.match.leaveFree} onPress={() => router.push(`/match/${m.id}/cancel`)} />
          </Card>
        ) : null}
        <TeamRoster participants={m.participants} capacity={m.capacity} myId={myId} cards={cards} onSlot={onSlot} onPlayer={(uid) => router.push(`/player/${uid}`)} />
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
            <T v="kicker" color={colors.gold} style={{ fontSize: 14, letterSpacing: 1 }}>{tr.match.squad(count, m.capacity)}</T>
            <T v="kicker" color={need > 0 ? colors.accent : colors.success} style={{ fontSize: 14, letterSpacing: 1, flexShrink: 1, textAlign: 'right' }}>
              {need > 0 ? tr.match.squadNeed(need, formatTime(m.joinDeadline)) : tr.match.squadDeadline(formatTime(m.joinDeadline))}
            </T>
          </View>
          <ProgressBar value={count / m.capacity} height={8} color={colors.goldFillB} markerAt={m.minPlayers / m.capacity} />
          <T v="small" style={{ fontSize: 12 }}>{tr.match.deadline(formatTime(m.joinDeadline), formatDuration(m.joinDeadline.getTime() - now))} · {tr.match.noFeeNote}</T>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 2 }}>
            {[tr.match.ruleOnTimeShort, tr.match.ruleJerseyShort].map((r) => (
              <AngledBox key={r} cut="button" stroke={colors.line} style={styles.rule}><T v="smallBold" style={{ fontSize: 12 }} numberOfLines={1}>{r}</T></AngledBox>
            ))}
          </View>
        </View>
        <View style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T v="kicker">{tr.match.pitchInfo}</T>
            <FavoriteButton on={isFav} label={isFav ? tr.favorites.fav(m.pitch.name) : tr.favorites.notFav(m.pitch.name)}
              onPress={() => toggleFav.mutate({ pitchId: m.pitch.id, on: !isFav })} />
          </View>
          <InfoRow icon="pin"><T v="small" style={{ fontSize: 14 }}>{m.pitch.address || `${m.pitch.district}, ${m.pitch.city}`} · {formatKm(m.pitch.distanceKm)}</T></InfoRow>
          <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
            {m.fieldLabel ? <StatusChip tone="light" icon={null} label={m.fieldLabel} /> : null}
            <StatusChip tone="light" icon={null} label={m.pitch.indoor ? tr.explore.indoor : tr.explore.outdoor} />
            {m.pitch.isPartner ? <StatusChip label={tr.match.autoBooking} /> : null}
            {m.pitch.isPublic ? <StatusChip tone="light" icon={null} label={tr.create.publicFree} /> : null}
            {m.pitch.ratingCount ? <StatusChip tone="accent" icon={null} label={tr.match.pitchRating(m.pitch.ratingAvg!.toFixed(1).replace('.', ','), m.pitch.ratingCount)} /> : null}
            {m.pitch.verified === false ? <StatusChip tone="muted" icon={null} label={tr.create.unverified} /> : null}
          </View>
          <T v="small" color={colors.textMuted} style={{ textDecorationLine: 'underline' }} accessibilityRole="button" onPress={() => router.push(`/report-pitch/${m.pitch.id}`)}>{tr.reportPitch.link}</T>
        </View>
        <View style={{ gap: space.sm }}>
          <T v="kicker">{tr.match.gameInfo}</T>
          <Card style={{ gap: space.md }}>
            {/* House rules on every match (short forms sit under the squad bar); the organizer's note below. */}
            <InfoRow icon="clock" color={colors.accent}><T v="bodySemi" style={{ fontSize: 14 }}>{tr.match.ruleOnTime}</T></InfoRow>
            <InfoRow icon="shirt" color={colors.accent}><T v="bodySemi" style={{ fontSize: 14 }}>{tr.match.ruleJersey}</T></InfoRow>
            {m.note ? (
              <View style={{ flexDirection: 'row', gap: space.md, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.divider }}>
                <Icon name="chat" size={20} color={colors.textMuted} />
                <View style={{ flex: 1, gap: 4 }}>
                  <T v="small">{tr.match.organizerNote}</T>
                  <T v="body">{m.note}</T>
                </View>
              </View>
            ) : null}
          </Card>
        </View>
        <Card onPress={() => router.push(`/player/${m.organizer.id}`)} accessibilityLabel={tr.player.openA11y(publicName(m.organizer.firstName, m.organizer.lastName))}
          style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}>
          <Avatar text={initials(m.organizer.firstName, m.organizer.lastName)} size={40} tone="accent" />
          <View style={{ flex: 1, gap: 2 }}>
            <T v="small">{tr.match.organizedBy}</T>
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
      <StickyBottomBar background={colors.bg}>
        {m.status === 'cancelled' || m.status === 'played' || m.status === 'disputed' ? (
          <T v="condensed" color={colors.textMuted} style={{ textAlign: 'center' }}>{m.status === 'cancelled' ? tr.myMatches.cancelledStatus : m.status === 'played' ? tr.myMatches.playedStatus : tr.myMatches.disputedStatus}</T>
        ) : iOrganize ? (
          <Button variant="gold" label={tr.manage.title} onPress={() => router.push(`/match/${m.id}/manage`)} />
        ) : iAmIn ? (
          <Button variant="secondary" label={tr.myMatches.leave} onPress={() => router.push(`/match/${m.id}/cancel`)} />
        ) : (
          <Button variant="gold" label={tr.match.reserve} sub={`${tr.match.freeNow} · ${m.seatPriceKurus ? tr.match.cashAtPitch(formatTRY(m.seatPriceKurus)) : tr.match.freePitch}`}
            onPress={() => router.push(`/match/${m.id}/checkout`)} />
        )}
      </StickyBottomBar>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hero: { flexDirection: 'row', alignItems: 'flex-end', paddingVertical: space.md, paddingLeft: space.lg, paddingRight: space.xl, gap: space.sm },
  tag: { paddingHorizontal: 10, paddingVertical: 2 },
  rule: { flex: 1, paddingHorizontal: 10, paddingVertical: 6 },
});
