import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Chip, ChipRow, Icon, IconButton, MatchCard, Screen, SearchInput, T } from '@/components';
import { colors, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { confirmedCount, myLocation } from '@/lib/mock';
import { useMyLocation } from '@/lib/location';
import { useMatches } from '@/lib/queries';
import { useExploreFilters } from '@/lib/exploreFilters';

export default function Explore() {
  const router = useRouter();
  const [chip, setChip] = useState(0);
  const loc = useMyLocation();
  const filters = useExploreFilters();
  const { data: matches = [] } = useMatches(loc, filters);
  const open = matches.filter((m) => m.status === 'open');
  const almost = open.filter((m) => m.minPlayers - confirmedCount(m) <= 1);
  const rest = open.filter((m) => !almost.includes(m));

  return (
    <Screen bottomSpace={space.lg} style={{ gap: 14 }}>
      <View style={styles.head}>
        <View style={{ gap: 4, flex: 1 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Icon name="pin" size={14} color={colors.textMuted} />
            <T v="small" style={{ fontSize: 14 }}>{myLocation}</T>
          </View>
          <T v="h1">{tr.explore.title}</T>
        </View>
        <IconButton icon="bell" label={tr.common.notifications} onPress={() => router.push('/notifications')} />
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <SearchInput label={tr.explore.searchA11y} placeholder={tr.explore.searchPlaceholder} left={<Icon name="search" size={18} color={colors.textMuted} />} />
        <Pressable accessibilityRole="button" accessibilityLabel={tr.explore.mapA11y} onPress={() => router.push('/map')} style={styles.mapBtn}>
          <Icon name="map" size={20} />
        </Pressable>
      </View>
      <ChipRow wrap>
        {tr.explore.chips.map((c, i) => <Chip key={c} label={c} selected={chip === i} onPress={() => setChip(i)} />)}
        <Chip label={tr.common.filter} icon="filter" onPress={() => router.push('/filters')} />
      </ChipRow>
      {matches.length === 0 ? <T v="muted" style={{ marginTop: space.lg, textAlign: 'center' }}>{tr.explore.empty}</T> : null}
      {almost.length > 0 ? <T v="label" style={{ marginTop: space.xs }}>{tr.explore.almostFull}</T> : null}
      {almost.map((m) => <MatchCard key={m.id} match={m} onPress={() => router.push(`/match/${m.id}`)} />)}
      {rest.length > 0 ? <T v="label" style={{ marginTop: space.xs }}>{tr.explore.thisWeek}</T> : null}
      {rest.map((m) => <MatchCard key={m.id} match={m} onPress={() => router.push(`/match/${m.id}`)} />)}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'flex-end', gap: space.md },
  mapBtn: { width: 46, height: 46, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
});
