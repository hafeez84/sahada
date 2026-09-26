import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Icon, MatchCard, SearchInput, Segmented, T } from '@/components';
import { colors, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { confirmedCount, matches } from '@/lib/mock';

const MALATYA = { latitude: 38.3552, longitude: 38.3095, latitudeDelta: 0.06, longitudeDelta: 0.06 };

export default function MapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const open = matches.filter((m) => m.status === 'open' || m.status === 'confirmed');
  const [selected, setSelected] = useState(open[0]?.id);
  const sel = open.find((m) => m.id === selected);

  return (
    <View style={{ flex: 1, backgroundColor: colors.mapBg }}>
      <MapView style={StyleSheet.absoluteFill} initialRegion={MALATYA} userInterfaceStyle="dark" showsPointsOfInterests={false}>
        {open.map((m, i) => {
          const on = m.id === selected;
          return (
            <Marker
              key={m.id}
              coordinate={{ latitude: m.pitch.lat + i * 0.004, longitude: m.pitch.lng + i * 0.003 }}
              onPress={() => setSelected(m.id)}
              accessibilityLabel={`${m.pitch.name} ${confirmedCount(m)}/${m.capacity}`}
            >
              <View style={[styles.pin, on && styles.pinOn]}>
                <T v="smallBold" color={on ? colors.onAccent : colors.text} style={{ fontSize: on ? 15 : 13 }}>{confirmedCount(m)}/{m.capacity}</T>
              </View>
            </Marker>
          );
        })}
      </MapView>
      <View style={[styles.top, { paddingTop: insets.top + space.sm }]}>
        <SearchInput label={tr.explore.mapSearch} placeholder={tr.explore.mapSearch} left={<Icon name="search" size={18} color={colors.textMuted} />} />
        <View style={{ width: 190 }}>
          <Segmented compact items={[tr.explore.list, tr.explore.map]} value={1} onChange={(i) => i === 0 && router.back()} />
        </View>
      </View>
      {sel ? (
        <View style={styles.card}>
          <MatchCard compact match={sel} onPress={() => router.push(`/match/${sel.id}`)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  top: { paddingHorizontal: space.lg, gap: 10 },
  pin: { height: 30, paddingHorizontal: 10, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, justifyContent: 'center' },
  pinOn: { height: 36, paddingHorizontal: 12, backgroundColor: colors.accent, borderWidth: 3, borderColor: colors.text },
  card: { position: 'absolute', left: space.lg, right: space.lg, bottom: space.lg },
});
