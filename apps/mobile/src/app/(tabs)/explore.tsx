import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Chip, ChipRow, ErrorState, Icon, IconButton, MatchCard, MatchCardSkeleton, MatchHero, Screen, SearchInput, T } from '@/components';
import { colors, space, sizes } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { confirmedCount } from '@/lib/mock';
import { useMyLocation } from '@/lib/location';
import { useMatches, useMyProfile, type MatchFilters } from '@/lib/queries';
import { useExploreFilters } from '@/lib/exploreFilters';
import { formatDayTime, istanbulDateAt } from '@/lib/format';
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
  const { data: all = [], isError, isPending, refetch } = useMatches(loc, { ...filters, ...quickFilter(chip) });
  const matches = all.filter((m) => foldTR(`${m.pitch.name} ${m.pitch.district} ${formatDayTime(m.startsAt)}`).includes(foldTR(q)));
  // The open match closest to confirming (with someone already in) gets the coral hero tile.
  const need = (m: (typeof matches)[number]) => m.minPlayers - confirmedCount(m);
  const hero = matches.filter((m) => m.status === 'open' && confirmedCount(m) > 0).sort((a, b) => need(a) - need(b))[0];
  const rest = matches.filter((m) => m !== hero);
  const open = all.filter((m) => m.status === 'open').length;

  return (
    <Screen bottomSpace={sizes.tabBar} style={{ gap: 14 }}>
      <View style={styles.head}>
        <View style={{ gap: 2, flex: 1 }}>
          <T v="kicker" color={colors.gold} style={{ fontSize: 12, letterSpacing: 3 }} numberOfLines={1}>{profile?.city ? tr.explore.openCount(profile.city, open) : ' '}</T>
          <T v="h1">{tr.explore.title}</T>
        </View>
        <IconButton icon="map" label={tr.explore.mapA11y} onPress={() => router.push('/map')} />
        <IconButton icon="bell" label={tr.common.notifications} onPress={() => router.push('/notifications')} />
      </View>
      <SearchInput label={tr.explore.searchA11y} value={q} onChangeText={setQ} placeholder={tr.explore.searchPlaceholder} left={<Icon name="search" size={18} color={colors.textMuted} />} />
      <ChipRow wrap>
        {tr.explore.chips.map((c, i) => <Chip key={c} label={c} selected={chip === i} onPress={() => setChip(chip === i ? -1 : i)} />)}
        <Chip label={tr.common.filter} icon="filter" onPress={() => router.push('/filters')} />
      </ChipRow>
      {isPending ? [0, 1, 2].map((i) => <MatchCardSkeleton key={i} />) : matches.length === 0 ? (isError ? <ErrorState onRetry={refetch} /> : <T v="muted" style={{ marginTop: space.lg, textAlign: 'center' }}>{tr.explore.empty}</T>) : null}
      {hero ? <MatchHero match={hero} onPress={() => router.push(`/match/${hero.id}`)} /> : null}
      {rest.length > 0 ? <T v="kicker" style={{ marginTop: space.xs }}>{tr.explore.thisWeek}</T> : null}
      {rest.map((m) => <MatchCard key={m.id} match={m} onPress={() => router.push(`/match/${m.id}`)} />)}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: space.sm },
});
