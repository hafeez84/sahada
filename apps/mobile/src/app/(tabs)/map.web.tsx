import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { MatchCard, Screen, T, ViewToggle } from '@/components';
import { colors, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useMyLocation } from '@/lib/location';
import { useMatches } from '@/lib/queries';

/** Web fallback: react-native-maps is native-only. The real map runs on iOS/Android (map.tsx). */
export default function MapWeb() {
  const router = useRouter();
  const loc = useMyLocation();
  const { data: matches = [] } = useMatches(loc, { allCities: true });
  return (
    <View style={{ flex: 1 }}>
      <Screen bottomSpace={sizes.tabBar + 60}>
        <View style={{ height: 240, borderRadius: 16, backgroundColor: colors.mapBg, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
          <T v="small">{tr.explore.mapWebOnly}</T>
        </View>
        <View style={{ gap: space.md }}>
          {matches.filter((m) => m.status === 'open').map((m) => <MatchCard key={m.id} compact match={m} onPress={() => router.push(`/match/${m.id}`)} />)}
        </View>
      </Screen>
      <ViewToggle showing="map" onPress={() => router.back()} />
    </View>
  );
}
