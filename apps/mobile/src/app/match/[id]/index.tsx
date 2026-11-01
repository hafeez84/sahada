import { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import * as WebBrowser from 'expo-web-browser';
import {
  AngledBox, Avatar, Button, Card, ConfirmedStamp, FavoriteButton, FlipReveal, FutMini, GoldWipe, Header, Icon, IconButton, InfoRow, InviteSheet, JoinToast, ProgressBar, Rays, Screen,
  StatusChip, StickyBottomBar, T, TeamRoster, Loading, useBecameTrue,
} from '@/components';
import { colors, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, formatDayLabel, formatDayTime, formatDuration, formatKm, formatTime, formatTRY, initials, pitchRating, publicName } from '@/lib/format';
import { confirmedCount } from '@/lib/mock';
import { hasFix, useMyLocation } from '@/lib/location';
import { useFavoritePitches, useMatch, useMatchCards, useMatchMedia, useMatchMvp, usePitch, useSetTeam, useToggleFavoritePitch } from '@/lib/queries';
import { useOnce } from '@/lib/seen';
import { useAuthState } from '@/lib/auth';

export default function MatchDetail() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loc = useMyLocation();
  const auth = useAuthState();
  const { data: m, isError, error, refetch } = useMatch(id, loc);
  const { data: favs = [] } = useFavoritePitches(loc);
  const toggleFav = useToggleFavoritePitch();
  const setTeam = useSetTeam();
  const { data: cards } = useMatchCards(id, m?.participants.length);
  const { data: media = [] } = useMatchMedia(id);
  // The pitch's live camera link (0045) comes with its details, not with the match.
  const { data: pitchInfo } = usePitch(m?.pitch.id, loc);
  const [viewing, setViewing] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 30000); return () => clearInterval(t); }, []);
  const myId = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.id : undefined;
  // Moments (design/fifa Motion*): a seat appearing while you watch, the first look at a confirmed
  // match, the MVP reveal once voting has closed.
  const mine = m ? m.participants.some((p) => p.person.id === myId) || m.organizer.id === myId : undefined;
  const [joined, clearJoined] = useBecameTrue(m ? m.participants.some((p) => p.person.id === myId) : undefined);
  const [stamp, markStamp] = useOnce(`seen_confirmed_${id}`, m?.status === 'confirmed' && !!mine);
  const { data: mvp } = useMatchMvp(id, m?.status === 'played');
  const [mvpNew, markMvp] = useOnce(`seen_mvp_${id}`, !!mvp);
  // The reveal plays once per device; mark it after the flip has finished.
  useEffect(() => { if (!mvpNew) return; const t = setTimeout(markMvp, 1500); return () => clearTimeout(t); }, [mvpNew]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!m) return error?.message === 'match_not_found' ? <MatchNotFound /> : <Loading error={isError} onRetry={refetch} />;
  const pitchR = pitchRating(m.pitch);

  const count = confirmedCount(m);
  const need = Math.max(0, m.minPlayers - count);
  const iAmIn = m.participants.some((p) => p.person.id === myId);
  const iOrganize = m.organizer.id === myId;
  const empties = m.capacity - count;
  const benchLeft = (m.benchSlots ?? 0) - m.participants.filter((p) => p.bench && p.status !== 'no_show').length;
  const isFav = favs.some((f) => f.id === m.pitch.id);
  const inChat = (iAmIn || iOrganize) && m.status !== 'cancelled';
  // An owner hosting at their own pitch holds no seat and has no side to pick.
  const iOrganizeOnly = iOrganize && !iAmIn;

  const me = m.participants.find((p) => p.person.id === myId);
  const live = ['open', 'booking', 'confirmed'].includes(m.status) && m.startsAt.getTime() > now;
  // reserve_seat refuses after the join deadline, when both the field and the bench are full, and a player the organizer removed.
  const pastDeadline = m.joinDeadline.getTime() <= now;
  const full = empties <= 0 && benchLeft <= 0;
  const joinable = live && !pastDeadline && !full && !m.removedMe;
  // Held/reserved seats can be given up until kick-off (cancel_seat); not after check-in.
  const canLeave = (me?.status === 'held' || me?.status === 'reserved') && m.startsAt.getTime() > now;
  // Rating is open to those who checked in, for rating_window_hours (48) after the end.
  const canRate = m.status === 'played' && me?.status === 'checked_in' && now < m.endsAt.getTime() + 48 * 3600 * 1000;
  // Empty slot on a side: join that side (via the confirm screen), or move my own seat there.
  const onSlot = iOrganizeOnly || !(me?.id ? live : joinable) ? undefined : (team: 1 | 2) => {
    if (me?.id) {
      if (!setTeam.isPending) setTeam.mutate({ participantId: me.id, matchId: m.id, team }, { onError: (e) => Alert.alert(tr.match.teamErrors[e.message] ?? tr.match.teamErrors.generic) });
    }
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
            <IconButton icon="share" label={tr.invite.button} onPress={() => setInviting(true)} />
          </View>
        </View>
        <AngledBox cut="panel" gradient={[colors.accentFill, colors.accentFillDeep]} style={styles.hero}>
          <View style={{ flex: 1, gap: 2 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
              <T v="h1" color={colors.onAccent} style={{ fontSize: 42, lineHeight: 42 }} numberOfLines={1}>{FORMAT_LABEL[m.format]}</T>
              {live && (empties > 0 || benchLeft > 0) ? <AngledBox cut="button" fill={colors.onAccent} style={styles.tag}><T v="chip" color={colors.accentFill} style={{ fontSize: 12 }}>{empties > 0 ? tr.match.spotsLeft(empties) : tr.match.benchLeft(benchLeft)}</T></AngledBox> : null}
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
        <TeamRoster participants={m.participants} capacity={m.capacity} benchSlots={m.benchSlots} myId={myId} cards={cards} onSlot={onSlot}
          onBench={!joinable || iOrganizeOnly ? undefined : () => router.push(`/match/${m.id}/checkout`)} onPlayer={(uid) => router.push(`/player/${uid}`)} />
        <View style={{ gap: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: space.sm }}>
            <T v="kicker" color={colors.gold} style={{ fontSize: 14, letterSpacing: 1 }}>{tr.match.squad(count, m.capacity)}</T>
            {live ? (
              <T v="kicker" color={need > 0 ? colors.accent : colors.success} style={{ fontSize: 14, letterSpacing: 1, flexShrink: 1, textAlign: 'right' }}>
                {need > 0 ? tr.match.squadNeed(need, formatTime(m.joinDeadline)) : tr.match.squadDeadline(formatTime(m.joinDeadline))}
              </T>
            ) : null}
          </View>
          <ProgressBar value={count / m.capacity} height={8} color={colors.goldFillB} markerAt={m.minPlayers / m.capacity} />
          {/* Deadline and match-day rules only matter before kick-off (played matches open here from Geçmiş). */}
          {live ? <T v="small" style={{ fontSize: 12 }}>{tr.match.deadline(formatTime(m.joinDeadline), formatDuration(m.joinDeadline.getTime() - now))}</T> : null}
          {live ? <View style={{ flexDirection: 'row', gap: 6, marginTop: 2 }}>
            {[tr.match.ruleOnTimeShort, tr.match.ruleJerseyShort].map((r) => (
              <AngledBox key={r} cut="button" stroke={colors.line} style={styles.rule}><T v="smallBold" style={{ fontSize: 12 }} numberOfLines={1}>{r}</T></AngledBox>
            ))}
          </View> : null}
        </View>
        {mvp && mvp.winners.length ? (
          <View style={{ alignItems: 'center', gap: space.sm, paddingVertical: space.md }}>
            <T v="h1Sm" color={colors.gold}>{tr.match.mvpTitle}</T>
            <View style={{ width: 260, height: 260, alignItems: 'center', justifyContent: 'center' }}>
              <Rays size={260} />
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                {mvp.winners.map((w) => (
                  <FlipReveal key={w.id} width={mvp.winners.length > 1 ? 110 : 150} instant={!mvpNew}
                    back={<AngledBox cut="card" gradient={[colors.cardGoldB, colors.goldFillB]} style={{ height: (mvp.winners.length > 1 ? 110 : 150) * 1.32, alignItems: 'center', justifyContent: 'center' }}>
                      <T v="hero" color={colors.cardInk} accessibilityLabel={tr.match.mvpHidden}>?</T>
                    </AngledBox>}
                    face={<FutMini scale={mvp.winners.length > 1 ? 1.3 : 1.8} overall={cards?.[w.id]} initials={initials(w.firstName, w.lastName)} name={publicName(w.firstName, w.lastName)} />} />
                ))}
              </View>
            </View>
            <T v="kicker" color={colors.gold}>{tr.match.mvpVotes(mvp.votes, mvp.voters)}</T>
          </View>
        ) : null}
        <View style={{ gap: space.sm }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <T v="kicker">{tr.match.pitchInfo}</T>
            <FavoriteButton on={isFav} label={isFav ? tr.favorites.fav(m.pitch.name) : tr.favorites.notFav(m.pitch.name)}
              onPress={() => !toggleFav.isPending && toggleFav.mutate({ pitchId: m.pitch.id, on: !isFav }, { onError: () => Alert.alert(tr.favorites.saveFailed) })} />
          </View>
          <InfoRow icon="pin"><T v="small" style={{ fontSize: 14 }}>{m.pitch.address || `${m.pitch.district}, ${m.pitch.city}`}{hasFix(loc) ? ` · ${formatKm(m.pitch.distanceKm)}` : ''}</T></InfoRow>
          <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
            {m.fieldLabel ? <StatusChip tone="light" icon={null} label={m.fieldLabel} /> : null}
            <StatusChip tone="light" icon={null} label={m.pitch.indoor ? tr.explore.indoor : tr.explore.outdoor} />
            {pitchInfo?.liveUrl ? <StatusChip tone="live" icon="video" label={tr.pitch.live} /> : null}
            {m.pitch.isPartner ? <StatusChip icon="shield" label={tr.explore.partner} /> : null}
            {m.pitch.isPublic ? <StatusChip tone="light" icon={null} label={tr.create.publicFree} /> : null}
            {pitchR ? <StatusChip tone="accent" icon={null} label={pitchR.google ? tr.pitch.googleRatingShort(pitchR.text, pitchR.count) : tr.match.pitchRating(pitchR.text, pitchR.count)} /> : null}
            {m.pitch.verified === false ? <StatusChip tone="muted" icon={null} label={tr.create.unverified} /> : null}
          </View>
          {pitchInfo?.liveUrl ? <Button small icon="play" label={tr.match.watchLive} onPress={() => WebBrowser.openBrowserAsync(pitchInfo.liveUrl!)} /> : null}
          <T v="smallBold" color={colors.accent} style={{ textDecorationLine: 'underline' }} accessibilityRole="button" onPress={() => router.push(`/pitch/${m.pitch.id}`)}>{tr.match.pitchDetails}</T>
          <T v="small" color={colors.textMuted} style={{ textDecorationLine: 'underline' }} accessibilityRole="button" onPress={() => router.push(`/report-pitch/${m.pitch.id}`)}>{tr.reportPitch.link}</T>
        </View>
        {media.length ? (
          <View style={{ gap: space.sm }}>
            <T v="kicker">{tr.match.media}</T>
            {/* Photos open here, as in the chat; videos play in the in-app browser. */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
              {media.map((x, i) => (
                <Pressable key={x.url} accessibilityRole={x.type === 'video' ? 'button' : 'imagebutton'}
                  accessibilityLabel={x.type === 'video' ? tr.match.videoN(i + 1) : tr.match.photoN(i + 1)}
                  onPress={() => (x.type === 'video' ? WebBrowser.openBrowserAsync(x.url) : setViewing(x.url))}>
                  {x.type === 'image' ? <Image source={{ uri: x.url }} style={styles.media} contentFit="cover" transition={150} /> : (
                    <View style={[styles.media, { backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }]}>
                      <Icon name="play" size={28} color={colors.gold} />
                    </View>
                  )}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : null}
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
        {/* A pitch's own match (owner-hosted): the pitch hosts, not a player; its admin may have no player card. */}
        {m.ownerHosted ? (
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md }}>
            <Icon name="pin" size={22} color={colors.gold} />
            <View style={{ flex: 1, gap: 2 }}>
              <T v="small">{tr.match.organizedBy}</T>
              <T v="bodyBold">{m.pitch.name}</T>
              <T v="small">{tr.match.pitchHostsNote}</T>
            </View>
          </Card>
        ) : (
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
        )}
      </Screen>
      <StickyBottomBar background={colors.bg}>
        {canRate ? (
          <Button variant="gold" icon="star" label={tr.myMatches.rateCta} onPress={() => router.push(`/match/${m.id}/rate`)} />
        ) : m.status === 'cancelled' || m.status === 'played' || m.status === 'disputed' ? (
          <>
            <T v="condensed" color={colors.textMuted} style={{ textAlign: 'center' }}>{m.status === 'cancelled' ? tr.myMatches.cancelledStatus : m.status === 'played' ? tr.myMatches.playedStatus : tr.myMatches.disputedStatus}</T>
            {m.status === 'cancelled' ? <Button small variant="secondary" label={tr.match.findOther} onPress={() => router.dismissTo('/explore')} /> : null}
          </>
        ) : iOrganize ? (
          <Button variant="gold" label={tr.manage.title} onPress={() => router.push(`/match/${m.id}/manage`)} />
        ) : iAmIn ? (
          canLeave ? <Button variant="secondary" label={tr.myMatches.leave} onPress={() => router.push(`/match/${m.id}/cancel`)} />
            : <T v="condensed" color={colors.textMuted} style={{ textAlign: 'center' }}>{me?.status === 'checked_in' ? tr.checkin.checkedIn : tr.match.alreadyIn}</T>
        ) : !joinable ? (
          // Full, closed or removed: say why and point to the other matches instead of a dead end.
          <>
            <T v="condensed" color={colors.textMuted} style={{ textAlign: 'center' }}>{m.removedMe ? tr.match.removedMe : full && !pastDeadline ? tr.match.matchFull : tr.match.joinClosed}</T>
            <Button small variant="secondary" label={tr.match.findOther} onPress={() => router.dismissTo('/explore')} />
          </>
        ) : (
          <Button variant="gold" label={tr.match.reserve} sub={m.seatPriceKurus ? tr.match.cashAtPitch(formatTRY(m.seatPriceKurus)) : tr.match.freePitch}
            onPress={() => router.push(`/match/${m.id}/checkout`)} />
        )}
      </StickyBottomBar>
      {joined ? <JoinToast label={tr.match.joinedToast} onDone={clearJoined} /> : null}
      {stamp && !joined ? <ConfirmedStamp title={tr.match.confirmedStamp} sub={tr.match.confirmedSub} onDone={markStamp} /> : null}
      <GoldWipe />
      {inviting ? <InviteSheet match={m} onClose={() => setInviting(false)} /> : null}
      <Modal visible={!!viewing} transparent animationType="fade" onRequestClose={() => setViewing(null)}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr.chat.photoClose} onPress={() => setViewing(null)} style={{ flex: 1, backgroundColor: colors.bg }}>
          <Image source={viewing ? { uri: viewing } : undefined} style={StyleSheet.absoluteFill} contentFit="contain" />
        </Pressable>
      </Modal>
    </View>
  );
}

/** get_match found nothing (an old link or notification, a deleted match): say so, offer the other matches. */
function MatchNotFound() {
  const router = useRouter();
  return (
    <Screen style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} />
      <T v="h1Sm">{tr.match.notFound}</T>
      <T v="muted">{tr.match.notFoundBody}</T>
      <Button label={tr.match.findOther} onPress={() => router.dismissTo('/explore')} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hero: { flexDirection: 'row', alignItems: 'flex-end', paddingVertical: space.md, paddingLeft: space.lg, paddingRight: space.xl, gap: space.sm },
  tag: { paddingHorizontal: 10, paddingVertical: 2 },
  rule: { flex: 1, paddingHorizontal: 10, paddingVertical: 6 },
  media: { width: 112, height: 112, borderRadius: radii.md },
});
