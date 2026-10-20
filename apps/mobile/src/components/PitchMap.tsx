import { useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline, type Region } from 'react-native-maps';
import { colors, currentScheme, radii, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FALLBACK_CENTER, type LatLng } from '@/lib/location';
import type { Pitch } from '@/lib/types';
import { mapsAvailable } from '@/lib/maps';
import { useMapPitches } from '@/lib/queries';
import { Icon } from './Icon';
import { PitchMapCard } from './PitchMapCard';
import { boxOf, PitchMarkers } from './PitchMarkers';
import { T } from './T';

/**
 * Pitch picker's map: nearest pitch pre-selected, tap a pin to look, "Seç" to pick. The map gets
 * the space; the selected pitch's card (rating, call, maps) sits under it. With a real GPS fix it shows me,
 * a dashed line to the selected pitch, and frames both. `browse` (no search text, no filter chip): every
 * pitch in view like Keşfet's map (map_pitches, count bubbles when zoomed out); otherwise the search results.
 */
export function PitchMap({ pitches, loc, onPick, browse }: { pitches: Pitch[]; loc: LatLng; onPick: (p: Pitch) => void; browse?: boolean }) {
  const map = useRef<MapView>(null);
  const start: Region = { latitude: loc.lat, longitude: loc.lng, latitudeDelta: 0.06, longitudeDelta: 0.06 };
  const [region, setRegion] = useState(start);
  // The MapView remounts on a new fix (its key); load that view's pitches.
  useEffect(() => setRegion(start), [loc.lat, loc.lng]);
  const { data: cells = [] } = useMapPitches(browse ? boxOf(region) : null, loc);
  const [selected, setSelected] = useState<Pitch>();
  // A pin I tapped; while searching only if it is still a result. Else the nearest result.
  const sel = (selected && (browse || pitches.some((p) => p.id === selected.id)) ? selected : undefined) ?? pitches[0];
  // useMyLocation hands back the FALLBACK_CENTER object itself when there is no fix.
  const me = loc === FALLBACK_CENTER ? null : { latitude: loc.lat, longitude: loc.lng };
  const pin = sel ? { latitude: sel.lat, longitude: sel.lng } : null;

  const frame = () => {
    if (!pin) return;
    if (me) map.current?.fitToCoordinates([me, pin], { edgePadding: { top: 70, right: 70, bottom: 70, left: 70 }, animated: true });
    else map.current?.animateCamera({ center: pin }, { duration: 300 });
  };
  // Re-frame when the selection or my position changes (not on every refetch), and once the map is ready.
  useEffect(frame, [sel?.id, me?.latitude, me?.longitude]);

  return (
    <View style={{ flex: 1, gap: space.sm }}>
      {mapsAvailable ? (
      <View style={styles.wrap}>
          <MapView
            ref={map}
            key={`${loc.lat},${loc.lng}`}
            style={StyleSheet.absoluteFill}
            initialRegion={start}
            onRegionChangeComplete={setRegion}
            userInterfaceStyle={currentScheme()}
            onMapReady={frame}
            onPress={Keyboard.dismiss}
            showsPointsOfInterests={false}
          >
            {me && pin ? <Polyline coordinates={[me, pin]} strokeColor={colors.accent} strokeWidth={2} lineDashPattern={[6, 6]} /> : null}
            {/* Our own "me" marker: it sits exactly where distances are measured from, unlike the OS dot. */}
            {me ? (
              <Marker coordinate={me} anchor={{ x: 0.5, y: 0.5 }} zIndex={2} tracksViewChanges={false}>
                <View accessible accessibilityLabel={tr.create.youAreHere} style={styles.me} />
              </Marker>
            ) : null}
            {browse ? (
              <PitchMarkers cells={cells} selectedId={sel?.id} onSelect={setSelected}
                onCluster={(lat, lng) => map.current?.animateToRegion({ latitude: lat, longitude: lng, latitudeDelta: region.latitudeDelta / 4, longitudeDelta: region.longitudeDelta / 4 }, 350)} />
            ) : pitches.map((p) => {
              const on = p.id === sel?.id;
              return (
                <Marker key={p.id} coordinate={{ latitude: p.lat, longitude: p.lng }} onPress={() => setSelected(p)} accessibilityLabel={p.name} zIndex={on ? 1 : 0}>
                  <View accessible accessibilityRole="button" accessibilityLabel={p.name} accessibilityState={{ selected: on }} style={[styles.pin, on && styles.pinOn]}>
                    <Icon name="pin" size={on ? 20 : 16} color={on ? colors.onAccent : colors.accent} />
                  </View>
                </Marker>
              );
            })}
          </MapView>
        </View>
      ) : (
        <View style={[styles.wrap, styles.noMap]}><T v="small">{tr.explore.mapWebOnly}</T></View>
      )}
      {sel ? <PitchMapCard pitch={sel} action={tr.create.choose} actionIcon="check" actionA11y={`${tr.create.choosePitch}: ${sel.name}`} onAction={() => onPick(sel)} /> : null}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  noMap: { flex: 0, minHeight: 0, height: 96, alignItems: 'center', justifyContent: 'center' },
  wrap: { flex: 1, minHeight: 200, overflow: 'hidden', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.mapBg },
  pin: { width: 32, height: 32, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  pinOn: { width: 40, height: 40, backgroundColor: colors.accent, borderWidth: 3, borderColor: colors.text },
  me: { width: 20, height: 20, borderRadius: radii.pill, backgroundColor: colors.success, borderWidth: 3, borderColor: colors.text },
}));
