import { useEffect, useRef, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { colors, currentScheme, radii, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FALLBACK_CENTER, type LatLng } from '@/lib/location';
import type { Pitch } from '@/lib/types';
import { formatKm, pitchRating } from '@/lib/format';
import { mapsAvailable } from '@/lib/maps';
import { Button } from './Button';
import { Icon } from './Icon';
import { T } from './T';

/**
 * Pitch picker's map: nearest pitch pre-selected, tap a pin to look, "Seç" to pick. The map gets
 * the space; the selected pitch is a one-line strip under it. With a real GPS fix it shows me,
 * a dashed line to the selected pitch, and frames both.
 */
export function PitchMap({ pitches, loc, onPick }: { pitches: Pitch[]; loc: LatLng; onPick: (p: Pitch) => void }) {
  const map = useRef<MapView>(null);
  const [selected, setSelected] = useState<string>();
  // Search/filters replace the list; fall back to the nearest result.
  const sel = pitches.find((p) => p.id === selected) ?? pitches[0];
  const selRating = sel ? pitchRating(sel) : null;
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
            initialRegion={{ latitude: loc.lat, longitude: loc.lng, latitudeDelta: 0.06, longitudeDelta: 0.06 }}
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
            {pitches.map((p) => {
              const on = p.id === sel?.id;
              return (
                <Marker key={p.id} coordinate={{ latitude: p.lat, longitude: p.lng }} onPress={() => setSelected(p.id)} accessibilityLabel={p.name} zIndex={on ? 1 : 0}>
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
      {sel ? (
        <View style={styles.card}>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="bodyBold" numberOfLines={1}>{sel.name}</T>
            <T v="small" numberOfLines={1}>
              {[formatKm(sel.distanceKm), sel.district || null, sel.isPublic ? tr.create.publicShort : sel.indoor ? tr.explore.indoorShort : tr.explore.outdoorShort,
                selRating ? (selRating.google ? tr.pitch.googleRatingMap(selRating.text) : `★ ${selRating.text}`) : null].filter(Boolean).join(' · ')}
            </T>
          </View>
          <Button small label={tr.create.choose} accessibilityLabel={`${tr.create.choosePitch}: ${sel.name}`} onPress={() => onPick(sel)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  noMap: { flex: 0, minHeight: 0, height: 96, alignItems: 'center', justifyContent: 'center' },
  wrap: { flex: 1, minHeight: 320, overflow: 'hidden', borderWidth: 1, borderColor: colors.line, backgroundColor: colors.mapBg },
  pin: { width: 32, height: 32, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  pinOn: { width: 40, height: 40, backgroundColor: colors.accent, borderWidth: 3, borderColor: colors.text },
  me: { width: 20, height: 20, borderRadius: radii.pill, backgroundColor: colors.success, borderWidth: 3, borderColor: colors.text },
  card: { flexDirection: 'row', alignItems: 'center', padding: space.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, gap: space.md },
}));
