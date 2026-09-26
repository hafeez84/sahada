import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { MatchCard, Screen, Segmented, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { matches } from '@/lib/mock';

/** Web fallback: react-native-maps is native-only. The real map runs on iOS/Android (map.tsx). */
export default function MapWeb() {
  const router = useRouter();
  return (
    <Screen>
      <View style={{ width: 190 }}>
        <Segmented compact items={[tr.explore.list, tr.explore.map]} value={1} onChange={(i) => i === 0 && router.back()} />
      </View>
      <View style={{ height: 240, borderRadius: 16, backgroundColor: colors.mapBg, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}>
        <T v="small">{tr.explore.mapWebOnly}</T>
      </View>
      <View style={{ gap: space.md }}>
        {matches.filter((m) => m.status === 'open').map((m) => <MatchCard key={m.id} compact match={m} onPress={() => router.push(`/match/${m.id}`)} />)}
      </View>
    </Screen>
  );
}
