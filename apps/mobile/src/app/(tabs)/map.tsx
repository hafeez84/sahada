import { useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Icon, ProgressBar, SearchInput, Segmented, T, tabBarBottom, useMatchCta } from '@/components';
import { colors, radii, sizes, space, themed, currentScheme } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, formatDayTime, formatKm, formatSeat } from '@/lib/format';
import { confirmedCount } from '@/lib/mock';
import { useMyLocation } from '@/lib/location';
import { useMatches } from '@/lib/queries';
import type { Match } from '@/lib/types';
import { foldTR } from '@/lib/cities';
import { mapsAvailable } from '@/lib/maps';
import MapFallback from './map.web';


export default function MapScreen() {
  return mapsAvailable ? <NativeMapScreen /> : <MapFallback />;
}

function NativeMapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const loc = useMyLocation();
  const [q, setQ] = useState('');
  // Other cities show up when the map is zoomed out; the Explore list stays on the user's city.
  const { data: matches = [] } = useMatches(loc, { allCities: true });
  const open = matches.filter((m) => foldTR(`${m.pitch.name} ${m.pitch.district}`).includes(foldTR(q)));
  const [selected, setSelected] = useState<string | undefined>(open[0]?.id);
  // matches load asynchronously, so the useState initializer above runs before any data exists —
  // pick the first pin once it arrives, but only if nothing has been explicitly selected yet.
  useEffect(() => {
    if (!selected && open.length > 0) setSelected(open[0].id);
  }, [open, selected]);
  const sel = open.find((m) => m.id === selected);

  return (
    <View style={{ flex: 1, backgroundColor: colors.mapBg }}>
      {/* Keyed on the location so the map recentres once GPS replaces the fallback (or I moved). */}
      <MapView key={`${loc.lat},${loc.lng}`} style={StyleSheet.absoluteFill} initialRegion={{ latitude: loc.lat, longitude: loc.lng, latitudeDelta: 0.06, longitudeDelta: 0.06 }} userInterfaceStyle={currentScheme()} showsPointsOfInterests={false} onPress={Keyboard.dismiss}>
        {open.map((m) => {
          const on = m.id === selected;
          // Matches at the same pitch would stack exactly; fan them out slightly.
          const i = open.filter((o) => o.pitch.id === m.pitch.id).indexOf(m);
          return (
            <Marker
              key={m.id}
              coordinate={{ latitude: m.pitch.lat + i * 0.0006, longitude: m.pitch.lng + i * 0.0006 }}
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
        <SearchInput label={tr.explore.mapSearch} value={q} onChangeText={setQ} placeholder={tr.explore.mapSearch} left={<Icon name="search" size={18} color={colors.textMuted} />} />
        <View style={{ width: 190 }}>
          <Segmented compact items={[tr.explore.list, tr.explore.map]} value={1} onChange={(i) => i === 0 && router.back()} />
        </View>
      </View>
      {sel ? <SelectedPitchCard match={sel} bottom={tabBarBottom(insets.bottom) + sizes.tabBar + space.md} onPress={() => router.push(`/match/${sel.id}`)} /> : null}
    </View>
  );
}

/** The card that floats over the map for the selected pin — denser than the list's MatchCard. */
function SelectedPitchCard({ match, bottom, onPress }: { match: Match; bottom: number; onPress: () => void }) {
  const count = confirmedCount(match);
  const need = Math.max(0, match.minPlayers - count);
  const shortName = match.pitch.name.replace(' Halı Saha', '');
  const cta = useMatchCta(match);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${formatDayTime(match.startsAt)}, ${shortName}`}
      onPress={onPress}
      style={[styles.card, { bottom }]}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: space.md }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="cardTime">{formatDayTime(match.startsAt)}</T>
          <T v="bodySemi" numberOfLines={1}>{shortName} · {FORMAT_LABEL[match.format]} · {formatKm(match.pitch.distanceKm)}</T>
        </View>
        <T v="price">{formatSeat(match.seatPriceKurus)}</T>
      </View>
      <ProgressBar value={count / match.capacity} color={need > 0 ? colors.accent : colors.success} />
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: space.md }}>
        <T v="smallBold" color={need > 0 ? colors.accent : colors.success} numberOfLines={1} style={{ flex: 1 }}>
          {need > 0 ? tr.explore.toConfirm(need) : tr.explore.confirmed} · {count}/{match.capacity}
        </T>
        <View style={styles.join}>
          <T v="bodyBold" color={colors.onAccent} style={{ fontSize: 14 }}>{cta}</T>
        </View>
      </View>
    </Pressable>
  );
}

const styles = themed(() => StyleSheet.create({
  top: { paddingHorizontal: space.lg, gap: 10 },
  pin: { height: 30, paddingHorizontal: 10, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, justifyContent: 'center' },
  pinOn: { height: 36, paddingHorizontal: 12, backgroundColor: colors.accent, borderWidth: 3, borderColor: colors.text },
  card: { position: 'absolute', left: space.lg, right: space.lg, paddingVertical: 14, paddingHorizontal: space.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, gap: 10 },
  join: { height: 34, paddingHorizontal: space.lg, backgroundColor: colors.accentFill, justifyContent: 'center' },
}));
