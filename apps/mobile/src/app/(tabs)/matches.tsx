import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AngledBox, Button, Card, ErrorState, Icon, MatchCardSkeleton, ProgressBar, Screen, Segmented, T } from '@/components';
import { colors, space, sizes } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayLabel, formatDayTime, formatDuration, formatTRY } from '@/lib/format';
import { confirmedCount } from '@/lib/mock';
import { shownKm, useMyLocation } from '@/lib/location';
import { useMyMatches, usePitchSearch } from '@/lib/queries';
import { setSelectedPitchId } from '@/lib/pitchSelection';
import { PitchDetails, pitchA11y } from '../create/pitch';
import { useAuthState } from '@/lib/auth';
import type { Match } from '@/lib/types';

const PAST_STATUS: Partial<Record<Match['status'], string>> = {
  played: tr.myMatches.playedStatus, cancelled: tr.myMatches.cancelledStatus, disputed: tr.myMatches.disputedStatus,
};
const DAY = 24 * 3600 * 1000;

export default function MyMatches() {
  const router = useRouter();
  const loc = useMyLocation();
  const auth = useAuthState();
  const [tab, setTab] = useState(0);
  const upcoming = tab === 0;
  const { data: myMatches = [], isError, isPending, refetch } = useMyMatches(loc, upcoming);
  // The rating window (rating_window_hours) is 48 h after the match: offer it on the upcoming tab while it's open.
  const { data: past = [] } = useMyMatches(loc, false);
  // Nothing coming up: the nearest pitches (same query as Keşfet's, so usually cached) to start one at.
  const { data: found = [] } = usePitchSearch(loc);
  const pitches = found.map((p) => ({ ...p, distanceKm: shownKm(loc, p.distanceKm) }));
  const myId = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.id : undefined;
  const short = (n: string) => n.replace(' Halı Saha', '');
  const now = Date.now();

  // The next confirmed match within a day gets the volt match-day band with check-in.
  const today = upcoming ? myMatches.find((m) => m.status === 'confirmed' && m.startsAt.getTime() - now < DAY) : undefined;
  const toRate = upcoming ? past.find((m) => m.status === 'played' && now - m.endsAt.getTime() < 2 * DAY
    && m.participants.some((p) => p.person.id === myId && p.status === 'checked_in')) : undefined;

  const band = (m: Match) => {
    const team = m.participants.find((p) => p.person.id === myId)?.team;
    const organizer = m.organizer.id === myId;
    return (
      <AngledBox key={m.id} cut="panel" gradient={[colors.accentFill, colors.accentFillDeep]} gradientAngle="diag" style={styles.band}>
        {/* The header opens the match (lobby, chat); the button below goes to check-in. */}
        <Pressable accessibilityRole="button" accessibilityLabel={`${tr.match.lobby}: ${formatDayTime(m.startsAt)}, ${short(m.pitch.name)}`}
          onPress={() => router.push(`/match/${m.id}`)} style={({ pressed }) => [{ gap: 4 }, pressed && { opacity: 0.85 }]}>
          <View style={styles.between}>
            <T v="kicker" color={colors.onAccent} style={{ fontSize: 12 }}>{tr.myMatches.matchDayBand(formatDayLabel(m.startsAt))}</T>
            <T v="kicker" color={colors.onAccent} style={{ fontSize: 12 }}>{tr.myMatches.startsIn(formatDuration(Math.max(0, m.startsAt.getTime() - now)))}</T>
          </View>
          <T v="h1" color={colors.onAccent} style={{ fontSize: 34, lineHeight: 36 }}>{formatDayTime(m.startsAt)}</T>
          <T v="kicker" color={colors.onAccent} style={{ fontSize: 15, letterSpacing: 1 }} numberOfLines={1}>
            {[short(m.pitch.name), m.format, team ? tr.match.teams[team - 1] : null].filter(Boolean).join(' · ')}
          </T>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={tr.myMatches.matchDay} onPress={() => router.push(`/match/${m.id}/checkin`)}
          style={({ pressed }) => pressed && { opacity: 0.85 }}>
          <AngledBox cut="button" fill={colors.onAccent} style={styles.bandCta}>
            <Icon name="pin" size={18} color={colors.cardGoldA} />
            <T v="button" color={colors.cardGoldA} style={{ fontSize: 20 }} numberOfLines={1}>{tr.myMatches.checkIn}</T>
          </AngledBox>
        </Pressable>
        {/* The organizer marks arrivals ("Geldi") and runs the cash list from the manage screen. */}
        {organizer ? (
          <T v="kicker" color={colors.onAccent} accessibilityRole="button" onPress={() => router.push(`/match/${m.id}/manage`)}
            style={{ textAlign: 'center', paddingVertical: 12, textDecorationLine: 'underline' }}>{tr.manage.title}</T>
        ) : null}
      </AngledBox>
    );
  };

  const tile = (m: Match) => {
    const amOrganizer = m.organizer.id === myId;
    const count = confirmedCount(m);
    const confirmed = m.status === 'confirmed';
    const [badge, badgeBg, badgeFg] = amOrganizer
      ? [tr.myMatches.organizerBadge, colors.cardGoldA, colors.onAccent]
      : confirmed ? [tr.myMatches.confirmed, colors.success, colors.onAccent] : [tr.myMatches.collecting(count, m.capacity), colors.accentFill, colors.onAccent];
    const go = m.status === 'booking' && amOrganizer ? `/match/${m.id}/booking` as const : `/match/${m.id}` as const;
    return (
      <Pressable key={m.id} onPress={() => router.push(go)} accessibilityRole="button" accessibilityLabel={`${formatDayTime(m.startsAt)}, ${short(m.pitch.name)}, ${badge}`}
        style={({ pressed }) => pressed && { opacity: 0.9 }}>
        <AngledBox cut="panel" fill={colors.panel} stroke={colors.line} style={styles.tile}>
          <View style={styles.between}>
            <AngledBox cut="button" fill={badgeBg} style={styles.badge}><T v="chip" color={badgeFg} style={{ fontSize: 12 }}>{badge}</T></AngledBox>
            <T v="kicker" style={{ fontSize: 13, letterSpacing: 0 }}>{formatDayLabel(m.startsAt)}</T>
          </View>
          <View style={[styles.between, { alignItems: 'baseline' }]}>
            <T v="condensed" style={{ fontSize: 22, lineHeight: 24 }}>{formatDayTime(m.startsAt)}</T>
            <T v="condensed" color={confirmed ? colors.success : colors.gold} style={{ fontSize: 15 }}>{count}/{m.capacity}</T>
          </View>
          <T v="small" style={{ fontSize: 13 }}>
            {short(m.pitch.name)} · {m.format.toUpperCase()} · {m.seatPriceKurus ? tr.myMatches.cashOnly(formatTRY(m.seatPriceKurus)) : tr.match.freePitch}
          </T>
          <ProgressBar value={count / m.capacity} height={5} color={confirmed ? colors.success : colors.goldFillB} />
        </AngledBox>
      </Pressable>
    );
  };

  const pastTile = (m: Match) => (
    <Pressable key={m.id} onPress={() => router.push(`/match/${m.id}`)} accessibilityRole="button"
      accessibilityLabel={`${short(m.pitch.name)}, ${formatDayTime(m.startsAt)}, ${PAST_STATUS[m.status] ?? ''}`}>
      <AngledBox cut="panel" stroke={colors.borderStrong} dashed style={[styles.tile, { flexDirection: 'row', alignItems: 'center' }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="condensed" color={colors.textMuted} style={{ fontSize: 18 }}>{short(m.pitch.name)} · {formatDayTime(m.startsAt)}</T>
          <T v="small">{PAST_STATUS[m.status]}</T>
        </View>
        <Icon name={m.status === 'played' ? 'check' : 'refund'} size={20} color={colors.textMuted} />
      </AngledBox>
    </Pressable>
  );

  return (
    <Screen bottomSpace={sizes.tabBar} style={{ gap: 12 }}>
      <View style={{ gap: 2 }}>
        <T v="kicker" color={colors.gold} style={{ fontSize: 12, letterSpacing: 3 }}>
          {isPending ? ' ' : upcoming ? tr.myMatches.kickerUpcoming(myMatches.length) : tr.myMatches.kickerPast(myMatches.length)}
        </T>
        <T v="h1">{tr.myMatches.title}</T>
      </View>
      <Segmented compact items={[tr.myMatches.upcoming, tr.myMatches.past]} value={tab} onChange={setTab} />
      {isPending ? [0, 1].map((i) => <MatchCardSkeleton key={i} />) : myMatches.length === 0 && isError ? <ErrorState onRetry={refetch} /> : myMatches.length === 0 ? (
        upcoming ? (
          <>
            <T v="muted" style={{ marginTop: space.sm }}>{tr.myMatches.emptyUpcoming}</T>
            {pitches.length ? <T v="kicker">{tr.myMatches.nearPitches}</T> : null}
            {pitches.slice(0, 3).map((p) => (
              <Card key={p.id} onPress={() => { setSelectedPitchId(p.id); router.push('/create'); }} accessibilityLabel={pitchA11y(p)} style={{ paddingVertical: space.md }}>
                <PitchDetails p={p} />
              </Card>
            ))}
            <Button icon="plus" label={tr.create.title} onPress={() => router.push('/create')} />
            <Button variant="secondary" icon="search" label={tr.myMatches.findMatch} onPress={() => router.push('/explore')} />
          </>
        ) : <T v="muted" style={{ marginTop: space.lg, textAlign: 'center' }}>{tr.myMatches.emptyPast}</T>
      ) : upcoming ? (
        <>
          {today ? band(today) : null}
          {myMatches.filter((m) => m !== today).map(tile)}
        </>
      ) : (
        <>
          <T v="kicker" style={{ marginTop: space.xs }}>{tr.myMatches.lastWeek}</T>
          {myMatches.map(pastTile)}
        </>
      )}
      {toRate ? (
        <AngledBox cut="panel" stroke={colors.goldFillB} dashed style={[styles.tile, { flexDirection: 'row', alignItems: 'center', gap: space.md }]}>
          <Icon name="star" size={22} color={colors.gold} />
          <View style={{ flex: 1 }}>
            <T v="bodyBold" style={{ fontSize: 14 }}>{tr.myMatches.rateTitle}</T>
            <T v="small" style={{ fontSize: 13 }}>{tr.myMatches.rateSub(short(toRate.pitch.name))}</T>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={`${tr.myMatches.rateCta}: ${short(toRate.pitch.name)}`} onPress={() => router.push(`/match/${toRate.id}/rate`)}>
            <AngledBox cut="button" gradient={[colors.cardGoldA, colors.goldFillB]} style={{ paddingHorizontal: 14, paddingVertical: 8 }}>
              <T v="chip" color={colors.onAccent} style={{ fontSize: 14 }}>{tr.myMatches.rateCta}</T>
            </AngledBox>
          </Pressable>
        </AngledBox>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.sm },
  band: { padding: space.lg, paddingRight: 24, gap: 4 },
  bandCta: { height: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, marginTop: 8 },
  tile: { paddingVertical: 12, paddingLeft: 14, paddingRight: 22, gap: 6 },
  badge: { paddingHorizontal: 10, paddingVertical: 2 },
});
