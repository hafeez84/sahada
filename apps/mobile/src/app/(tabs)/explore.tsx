import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AngledBox, Button, Card, Chip, ChipRow, CupTile, ErrorState, Icon, IconButton, MatchCard, MatchCardSkeleton, MatchHero, Screen, SearchInput, StatusChip, T, ViewToggle } from '@/components';
import { colors, space, sizes } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { confirmedCount } from '@/lib/mock';
import { hasFix, NEAR_KM, shownKm, useMyLocation } from '@/lib/location';
import { useAppFlag, useLeaderboard, useMatches, useMyProfile, usePitchSearch, useTournaments, type MatchFilters } from '@/lib/queries';
import { setExploreFilters, useExploreFilters } from '@/lib/exploreFilters';
import { formatDayTime, formatKm, formatMonthYear, inTR, istanbulDateAt, publicName } from '@/lib/format';
import { foldTR } from '@/lib/cities';

// Quick chips (tr.explore.chips): today, next 7 days, 7v7. Applied on top of the Filters sheet.
function quickFilter(chip: number): MatchFilters {
  if (chip === 0) return { to: istanbulDateAt(1, 0) };
  if (chip === 1) return { to: istanbulDateAt(7, 0) };
  if (chip === 2) return { format: '7v7' };
  return {};
}

export default function Explore() {
  const router = useRouter();
  const [chip, setChip] = useState(-1);
  const [q, setQ] = useState('');
  const loc = useMyLocation();
  const { data: profile } = useMyProfile();
  const filters = useExploreFilters();
  // With a position fix: everything within NEAR_KM of where I am now, across city lines; else my city.
  const near = hasFix(loc);
  const { data: all = [], isError, isPending, refetch } = useMatches(loc, {
    ...filters, ...quickFilter(chip), ...(near ? { allCities: true, maxDistanceKm: filters.maxDistanceKm ?? NEAR_KM } : {}),
  });
  const matches = all.filter((m) => foldTR(`${m.pitch.name} ${m.pitch.district} ${formatDayTime(m.startsAt)}`).includes(foldTR(q)));
  // The open match closest to confirming (with someone already in) gets the volt hero tile.
  const need = (m: (typeof matches)[number]) => m.minPlayers - confirmedCount(m);
  const hero = matches.filter((m) => m.status === 'open' && confirmedCount(m) > 0).sort((a, b) => need(a) - need(b))[0];
  const rest = matches.filter((m) => m !== hero);
  const open = all.filter((m) => m.status === 'open').length;
  const city = profile?.city;
  const where = near ? tr.explore.nearby : city;
  // With no chip or filter on, an empty list means nothing open near me (or in my city) at all.
  const filtersOn = Object.values(filters).some((v) => v != null && v !== false);
  const unfiltered = chip === -1 && !filtersOn;
  const cityEmpty = unfiltered && !isPending && !isError && all.length === 0;
  // The next cup in my city that hasn't happened yet sits above the matches.
  const { data: cups = [] } = useTournaments();
  const cup = cups.find((c) => (c.status === 'open' || c.status === 'closed') && c.startsAt.getTime() > Date.now());
  // "Şehrin enleri" tile: this month's most active player in my city (0048), or an invite while the list is
  // empty. app_config.explore_leaderboard (0059) switches it off from Supabase.
  const showBoard = useAppFlag('explore_leaderboard', true);
  const { data: board } = useLeaderboard(0);
  const leader = board?.lists.matches[0];
  const boardLine = leader ? tr.leaderboard.leader(publicName(leader.firstName, leader.lastName), tr.leaderboard.value.matches(leader.value)) : tr.leaderboard.tileEmpty;
  // The nearest pitches (near me, else in my city) with a live camera (0045/0051), like Altıpas's varsistemi row.
  const { data: pitches = [] } = usePitchSearch(loc);
  const showCams = useAppFlag('explore_cameras', true);
  const cams = showCams ? pitches.filter((p) => p.liveUrl).slice(0, 3) : [];

  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={sizes.tabBar + 60} style={{ gap: 14 }}>
        <View style={styles.head}>
          <View style={{ gap: 2, flex: 1 }}>
            <T v="kicker" color={colors.gold} style={{ fontSize: 12, letterSpacing: 3 }} numberOfLines={1}>{where ? tr.explore.openCount(where, open) : ' '}</T>
            <T v="h1">{tr.explore.title}</T>
          </View>
          <IconButton icon="bell" label={tr.common.notifications} onPress={() => router.push('/notifications')} />
        </View>
        <SearchInput label={tr.explore.searchA11y} value={q} onChangeText={setQ} placeholder={tr.explore.searchPlaceholder} left={<Icon name="search" size={18} color={colors.textMuted} />} />
        <ChipRow wrap>
          {tr.explore.chips.map((c, i) => <Chip key={c} label={c} selected={chip === i} onPress={() => setChip(chip === i ? -1 : i)} />)}
          {/* Lit while the Filters sheet has something applied, so an emptier list has a visible cause. */}
          <Chip label={tr.common.filter} icon="filter" selected={filtersOn} onPress={() => router.push('/filters')} />
        </ChipRow>
        {isPending ? [0, 1, 2].map((i) => <MatchCardSkeleton key={i} />)
          : cityEmpty && where ? <FirstMatchCard inCity={near ? tr.explore.nearby : inTR(where)} onPress={() => router.push('/create')} />
          : matches.length === 0 ? (isError ? <ErrorState onRetry={refetch} /> : (
            // Nothing matches the search or filters: say so and offer to clear them, instead of "no matches nearby".
            <View style={{ gap: space.md, marginTop: space.lg, alignItems: 'center' }}>
              <T v="muted" style={{ textAlign: 'center' }}>{unfiltered && !q.trim() ? tr.explore.empty : tr.explore.filteredEmpty}</T>
              {unfiltered && !q.trim() ? <Button small label={tr.create.title} icon="plus" onPress={() => router.push('/create')} />
                : <Button small variant="secondary" label={tr.explore.clearFilters} onPress={() => { setChip(-1); setQ(''); setExploreFilters({}); }} />}
            </View>
          )) : null}
        {cup ? (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.xs }}>
              <T v="kicker">{tr.cup.listTitle}</T>
              {cups.length > 1 ? <T v="kicker" color={colors.gold} accessibilityRole="link" onPress={() => router.push('/tournaments')}>{tr.cup.seeAll}</T> : null}
            </View>
            <CupTile cup={cup} onPress={() => router.push(`/tournament/${cup.id}`)} />
          </>
        ) : null}
        {hero ? <MatchHero match={hero} onPress={() => router.push(`/match/${hero.id}`)} /> : null}
        {showBoard && board ? (
          <Card onPress={() => router.push('/leaderboard')} style={styles.board} accessibilityLabel={tr.leaderboard.tileA11y(boardLine)}>
            <AngledBox cut="icon" fill={colors.surface2} style={styles.boardIcon}><Icon name="trophy" size={20} color={colors.gold} /></AngledBox>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="kicker" color={colors.gold} style={{ fontSize: 12 }}>{tr.leaderboard.tile(formatMonthYear(board.month))}</T>
              <T v="bodyBold" numberOfLines={1}>{boardLine}</T>
            </View>
            <Icon name="chevron" size={18} color={colors.textMuted} />
          </Card>
        ) : null}
        {cams.length ? (
          <>
            <View style={{ gap: 2, marginTop: space.xs }}>
              <T v="kicker">{tr.pitch.cameraPitches}</T>
              <T v="small">{tr.pitch.cameraPitchesNote}</T>
            </View>
            {cams.map((p) => (
              <Card key={p.id} onPress={() => router.push(`/pitch/${p.id}`)} style={styles.board}
                accessibilityLabel={[p.name, p.district, formatKm(shownKm(loc, p.distanceKm)), tr.pitch.liveA11y].filter(Boolean).join(', ')}>
                <AngledBox cut="icon" fill={colors.surface2} style={styles.boardIcon}><Icon name="video" size={20} color={colors.danger} /></AngledBox>
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="bodyBold" numberOfLines={1}>{p.name}</T>
                  <T v="small" numberOfLines={1}>{[p.district, formatKm(shownKm(loc, p.distanceKm))].filter(Boolean).join(' · ')}</T>
                </View>
                <StatusChip tone="live" icon={null} label={tr.pitch.live} />
              </Card>
            ))}
          </>
        ) : null}
        {rest.length > 0 ? <T v="kicker" style={{ marginTop: space.xs }}>{tr.explore.thisWeek}</T> : null}
        {rest.map((m) => <MatchCard key={m.id} match={{ ...m, pitch: { ...m.pitch, distanceKm: shownKm(loc, m.pitch.distanceKm) } }} onPress={() => router.push(`/match/${m.id}`)} />)}
      </Screen>
      <ViewToggle showing="list" onPress={() => router.push('/map')} />
    </View>
  );
}

/** My city has no open match: invite me to open the first one, in the volt look of the hero tile. */
function FirstMatchCard({ inCity, onPress }: { inCity: string; onPress: () => void }) {
  const ink = colors.onAccent;
  const body = tr.explore.firstBody(inCity);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${tr.explore.firstTitle}. ${body}`}
      style={({ pressed }) => pressed && { opacity: 0.92 }}>
      <AngledBox cut="panel" gradient={[colors.accentFill, colors.accentFillDeep]} gradientAngle="diag" style={styles.first}>
        <AngledBox cut="button" fill={ink} style={styles.firstTag}>
          <T v="kicker" color={colors.accentFill} style={{ fontSize: 12 }}>{tr.explore.firstTag}</T>
        </AngledBox>
        <T v="h1" color={ink} style={{ fontSize: 40, lineHeight: 40 }} numberOfLines={1} adjustsFontSizeToFit>{tr.explore.firstTitle}</T>
        <T v="body" color={ink}>{body}</T>
        <AngledBox cut="button" fill={ink} style={styles.firstCta}>
          <T v="button" color={colors.cardGoldA} style={{ fontSize: 20 }} numberOfLines={1}>{tr.create.title}</T>
        </AngledBox>
      </AngledBox>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
  first: { padding: space.lg, paddingRight: 26, gap: 10 },
  firstTag: { alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 3 },
  firstCta: { height: 46, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  board: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  boardIcon: { width: 44, height: 40, alignItems: 'center', justifyContent: 'center' },
});
