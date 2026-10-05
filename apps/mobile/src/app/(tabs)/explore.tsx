import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Chip, ChipRow, ErrorState, Icon, IconButton, MatchCard, MatchCardSkeleton, Screen, SearchInput, T } from '@/components';
import { colors, radii, space, themed, sizes } from '@/theme/tokens';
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
  const almost = matches.filter((m) => m.status === 'open' && m.minPlayers - confirmedCount(m) <= 1);
  const rest = matches.filter((m) => !almost.includes(m));

  return (
    <Screen bottomSpace={sizes.tabBar} style={{ gap: 14 }}>
      <View style={styles.head}>
        <View style={{ gap: 4, flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="pin" size={14} color={colors.textMuted} />
            <T v="small" style={{ fontSize: 14 }}>{profile?.city ?? ''}</T>
          </View>
          <T v="h1">{tr.explore.title}</T>
        </View>
        <IconButton icon="bell" label={tr.common.notifications} onPress={() => router.push('/notifications')} />
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <SearchInput label={tr.explore.searchA11y} value={q} onChangeText={setQ} placeholder={tr.explore.searchPlaceholder} left={<Icon name="search" size={18} color={colors.textMuted} />} />
        <Pressable accessibilityRole="button" accessibilityLabel={tr.explore.mapA11y} onPress={() => router.push('/map')} style={styles.mapBtn}>
          <Icon name="map" size={20} />
        </Pressable>
      </View>
      <ChipRow wrap>
        {tr.explore.chips.map((c, i) => <Chip key={c} label={c} selected={chip === i} onPress={() => setChip(chip === i ? -1 : i)} />)}
        <Chip label={tr.common.filter} icon="filter" onPress={() => router.push('/filters')} />
      </ChipRow>
      {isPending ? [0, 1, 2].map((i) => <MatchCardSkeleton key={i} />) : matches.length === 0 ? (isError ? <ErrorState onRetry={refetch} /> : <T v="muted" style={{ marginTop: space.lg, textAlign: 'center' }}>{tr.explore.empty}</T>) : null}
      {almost.length > 0 ? <T v="label" style={{ marginTop: space.xs }}>{tr.explore.almostFull}</T> : null}
      {almost.map((m) => <MatchCard key={m.id} match={m} onPress={() => router.push(`/match/${m.id}`)} />)}
      {rest.length > 0 ? <T v="label" style={{ marginTop: space.xs }}>{tr.explore.thisWeek}</T> : null}
      {rest.map((m) => <MatchCard key={m.id} match={m} onPress={() => router.push(`/match/${m.id}`)} />)}
    </Screen>
  );
}

const styles = themed(() => StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  mapBtn: { width: 46, height: 46, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
}));
