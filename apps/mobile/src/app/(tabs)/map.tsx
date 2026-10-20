import { useEffect, useRef, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import MapView, { Marker, type Region } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Icon, PitchMapCard, ProgressBar, SearchInput, T, tabBarBottom, useMatchCta, ViewToggle } from '@/components';
import { colors, radii, sizes, space, themed, currentScheme } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, formatDayTime, formatKm, formatSeat } from '@/lib/format';
import { confirmedCount } from '@/lib/mock';
import { hasFix, useMyLocation } from '@/lib/location';
import { useMapPitches, useMatches, usePitchSearch, type MapBox } from '@/lib/queries';
import { setSelectedPitchId } from '@/lib/pitchSelection';
import type { Match, Pitch } from '@/lib/types';
import { foldTR } from '@/lib/cities';
import { mapsAvailable } from '@/lib/maps';
import MapFallback from './map.web';

// All of Türkiye: only while my city's pitches are still unknown (no fix, nothing loaded yet).
const TURKIYE: Region = { latitude: 39.0, longitude: 35.2, latitudeDelta: 11, longitudeDelta: 18 };
// The map opens on ~30 km around me (or around my city's centre); zooming out shows the rest of Türkiye.
const AROUND = 0.55;
const median = (xs: number[]) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];
// Zoomed out past ~9 km of map height, pitches group into count bubbles (about 8 rows of cells on screen).
const CLUSTER_ABOVE = 0.08;

/** The visible area, rounded so small pans reuse the cached query. */
function boxOf(r: Region): MapBox {
  const round = (n: number) => Math.round(n * 1000) / 1000;
  const cell = r.latitudeDelta > CLUSTER_ABOVE ? Number((r.latitudeDelta / 8).toPrecision(2)) : 0;
  return {
    minLat: round(r.latitude - r.latitudeDelta / 2), maxLat: round(r.latitude + r.latitudeDelta / 2),
    minLng: round(r.longitude - r.longitudeDelta / 2), maxLng: round(r.longitude + r.longitudeDelta / 2), cell,
  };
}

export default function MapScreen() {
  return mapsAvailable ? <NativeMapScreen /> : <MapFallback />;
}

type Selected = { match: string } | { pitch: Pitch } | null;

function NativeMapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const loc = useMyLocation();
  const map = useRef<MapView>(null);
  const [q, setQ] = useState('');
  // Without a fix, search_pitches returns my profile city's pitches (the query Keşfet already ran): their
  // median position stands in for the city centre.
  const { data: cityPitches = [] } = usePitchSearch(loc);
  const centre = hasFix(loc) ? loc
    : cityPitches.length ? { lat: median(cityPitches.map((p) => p.lat)), lng: median(cityPitches.map((p) => p.lng)) } : null;
  const start: Region = centre ? { latitude: centre.lat, longitude: centre.lng, latitudeDelta: AROUND, longitudeDelta: AROUND } : TURKIYE;
  const [region, setRegion] = useState<Region>(start);
  const [box, setBox] = useState<MapBox>(boxOf(start));
  // The MapView remounts on a new fix (its key); start the pitch query from that view too.
  useEffect(() => { setRegion(start); setBox(boxOf(start)); }, [start.latitude, start.longitude]);
  // Every open match in Türkiye (they are few); pitches load for the visible area.
  const { data: matches = [] } = useMatches(loc, { allCities: true });
  const { data: cells = [] } = useMapPitches(box, loc);
  const hit = (name: string, district?: string) => foldTR(`${name} ${district ?? ''}`).includes(foldTR(q));
  const open = matches.filter((m) => hit(m.pitch.name, m.pitch.district));
  // A pitch with an open match shows the match pin only.
  const withMatch = new Set(open.map((m) => m.pitch.id));
  const pitchPins = cells.filter((c) => !c.pitch || (!withMatch.has(c.pitch.id) && hit(c.pitch.name, c.pitch.district)));
  const [selected, setSelected] = useState<Selected>(null);
  // Matches load asynchronously: select the nearest one once they arrive, unless I already picked something.
  useEffect(() => {
    if (!selected && open.length > 0) setSelected({ match: open[0].id });
  }, [open, selected]);
  const selMatch = selected && 'match' in selected ? open.find((m) => m.id === selected.match) : undefined;
  const selPitch = selected && 'pitch' in selected ? selected.pitch : undefined;
  const [cardH, setCardH] = useState(0);
  const cardBottom = tabBarBottom(insets.bottom) + sizes.tabBar + space.md;
  const hasCard = !!(selMatch || selPitch);

  const zoomInto = (lat: number, lng: number) =>
    map.current?.animateToRegion({ latitude: lat, longitude: lng, latitudeDelta: region.latitudeDelta / 4, longitudeDelta: region.longitudeDelta / 4 }, 350);

  return (
    <View style={{ flex: 1, backgroundColor: colors.mapBg }}>
      {/* Keyed on the start centre so the map recentres once GPS (or my city's pitches) arrive, or I moved. */}
      <MapView ref={map} key={`${start.latitude},${start.longitude}`} style={StyleSheet.absoluteFill} initialRegion={start} userInterfaceStyle={currentScheme()}
        showsPointsOfInterests={false} onPress={Keyboard.dismiss}
        onRegionChangeComplete={(r) => { setRegion(r); setBox(boxOf(r)); }}>
        {pitchPins.map((c) => c.pitch ? (
          // Re-keyed on selection: with tracksViewChanges off, a marker only redraws when it remounts.
          <Marker key={`${c.pitch.id}:${selPitch?.id === c.pitch.id}`} coordinate={{ latitude: c.lat, longitude: c.lng }} tracksViewChanges={false}
            onPress={() => setSelected({ pitch: c.pitch! })} accessibilityLabel={c.pitch.name}>
            <View accessible accessibilityRole="button" accessibilityLabel={c.pitch.name} style={[styles.pitch, selPitch?.id === c.pitch.id && styles.pitchOn]}>
              <Icon name="pin" size={selPitch?.id === c.pitch.id ? 18 : 14} color={selPitch?.id === c.pitch.id ? colors.onAccent : colors.accent} />
            </View>
          </Marker>
        ) : (
          <Marker key={`${c.lat},${c.lng},${c.n}`} coordinate={{ latitude: c.lat, longitude: c.lng }} tracksViewChanges={false}
            onPress={() => zoomInto(c.lat, c.lng)} accessibilityLabel={tr.explore.clusterA11y(c.n)}>
            <View accessible accessibilityRole="button" accessibilityLabel={tr.explore.clusterA11y(c.n)} style={[styles.cluster, c.n >= 100 && styles.clusterBig]}>
              <T v="smallBold" color={colors.text} style={{ fontSize: 13 }}>{c.n}</T>
            </View>
          </Marker>
        ))}
        {open.map((m) => {
          const on = m.id === selMatch?.id;
          // Matches at the same pitch would stack exactly; fan them out slightly.
          const i = open.filter((o) => o.pitch.id === m.pitch.id).indexOf(m);
          return (
            <Marker key={m.id} coordinate={{ latitude: m.pitch.lat + i * 0.0006, longitude: m.pitch.lng + i * 0.0006 }} zIndex={on ? 3 : 2}
              onPress={() => setSelected({ match: m.id })} accessibilityLabel={`${m.pitch.name} ${confirmedCount(m)}/${m.capacity}`}>
              <View style={[styles.pin, on && styles.pinOn]}>
                <T v="smallBold" color={on ? colors.onAccent : colors.text} style={{ fontSize: on ? 15 : 13 }}>{confirmedCount(m)}/{m.capacity}</T>
              </View>
            </Marker>
          );
        })}
      </MapView>
      <View style={[styles.top, { paddingTop: insets.top + space.sm }]}>
        <SearchInput label={tr.explore.mapSearch} value={q} onChangeText={setQ} placeholder={tr.explore.mapSearch} left={<Icon name="search" size={18} color={colors.textMuted} />} />
      </View>
      {selMatch ? <SelectedMatchCard match={selMatch} bottom={cardBottom} onLayout={setCardH} onPress={() => router.push(`/match/${selMatch.id}`)} /> : null}
      {selPitch ? (
        <View style={[styles.float, { bottom: cardBottom }]} onLayout={(e) => setCardH(e.nativeEvent.layout.height)}>
          <PitchMapCard pitch={selPitch} action={tr.pitch.createHere}
            onAction={() => { setSelectedPitchId(selPitch.id); router.push('/create'); }}
            onDetails={() => router.push(`/pitch/${selPitch.id}`)} />
        </View>
      ) : null}
      <ViewToggle showing="map" raised={hasCard ? cardH + space.sm : 0} onPress={() => router.back()} />
    </View>
  );
}

/** The card that floats over the map for the selected match pin — denser than the list's MatchCard. */
function SelectedMatchCard({ match, bottom, onPress, onLayout }: { match: Match; bottom: number; onPress: () => void; onLayout: (h: number) => void }) {
  const count = confirmedCount(match);
  const need = Math.max(0, match.minPlayers - count);
  const shortName = match.pitch.name.replace(' Halı Saha', '');
  const cta = useMatchCta(match);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${formatDayTime(match.startsAt)}, ${shortName}`}
      onPress={onPress}
      onLayout={(e) => onLayout(e.nativeEvent.layout.height)}
      style={[styles.float, styles.card, { bottom }]}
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
  pitch: { width: 26, height: 26, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  pitchOn: { width: 36, height: 36, backgroundColor: colors.accent, borderWidth: 3, borderColor: colors.text },
  cluster: { minWidth: 34, height: 34, paddingHorizontal: 8, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.cardGoldA, alignItems: 'center', justifyContent: 'center' },
  clusterBig: { minWidth: 44, height: 44 },
  float: { position: 'absolute', left: space.lg, right: space.lg },
  card: { paddingVertical: 14, paddingHorizontal: space.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, gap: 10 },
  join: { height: 34, paddingHorizontal: space.lg, backgroundColor: colors.accentFill, justifyContent: 'center' },
}));
