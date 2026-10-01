import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { colors, currentScheme, radii, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { MALATYA_CENTER, type LatLng } from '@/lib/location';
import type { Pitch } from '@/lib/types';
import { Button } from './Button';
import { Icon } from './Icon';

/**
 * Pitch picker's map: nearest pitch pre-selected, tap a pin to look, "Bu sahayı seç" to pick.
 * With a real GPS fix it shows me, a dashed line to the selected pitch, and frames both.
 */
export function PitchMap({ pitches, loc, onPick, details }: {
  pitches: Pitch[]; loc: LatLng; onPick: (p: Pitch) => void; details: (p: Pitch) => React.ReactNode;
}) {
  const map = useRef<MapView>(null);
  const [selected, setSelected] = useState<string>();
  const [cardH, setCardH] = useState(0);
  // Search/filters replace the list; fall back to the nearest result.
  const sel = pitches.find((p) => p.id === selected) ?? pitches[0];
  // useMyLocation hands back the MALATYA_CENTER object itself when there is no fix.
  const me = loc === MALATYA_CENTER ? null : { latitude: loc.lat, longitude: loc.lng };
  const pin = sel ? { latitude: sel.lat, longitude: sel.lng } : null;

  const frame = () => {
    if (!pin) return;
    if (me) map.current?.fitToCoordinates([me, pin], { edgePadding: { top: 70, right: 70, bottom: 70, left: 70 }, animated: true });
    else map.current?.animateCamera({ center: pin }, { duration: 300 });
  };
  // Re-frame when the selection or my position changes (not on every refetch), and once the map is ready.
  useEffect(frame, [sel?.id, me?.latitude, me?.longitude]);

  return (
    <View style={styles.wrap}>
      <MapView
        ref={map}
        key={`${loc.lat},${loc.lng}`}
        style={StyleSheet.absoluteFill}
        initialRegion={{ latitude: loc.lat, longitude: loc.lng, latitudeDelta: 0.06, longitudeDelta: 0.06 }}
        userInterfaceStyle={currentScheme()}
        onMapReady={frame}
        showsPointsOfInterests={false}
        // Centre pins in the part of the map the card doesn't cover.
        mapPadding={{ top: 0, right: 0, bottom: cardH, left: 0 }}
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
      {sel ? (
        <View style={styles.card} onLayout={(e) => setCardH(e.nativeEvent.layout.height + space.md)}>
          {details(sel)}
          <Button small label={tr.create.choosePitch} onPress={() => onPick(sel)} />
        </View>
      ) : null}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { flex: 1, minHeight: 360, borderRadius: radii.card, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.mapBg },
  pin: { width: 32, height: 32, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  pinOn: { width: 40, height: 40, backgroundColor: colors.accent, borderWidth: 3, borderColor: colors.text },
  me: { width: 20, height: 20, borderRadius: radii.pill, backgroundColor: colors.success, borderWidth: 3, borderColor: colors.text },
  card: { position: 'absolute', left: space.md, right: space.md, bottom: space.md, padding: space.md, borderRadius: radii.card, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: space.md },
}));
