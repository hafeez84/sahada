import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { colors, currentScheme, radii, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import type { LatLng } from '@/lib/location';
import type { Pitch } from '@/lib/types';
import { Button } from './Button';
import { Icon } from './Icon';

/** Pitch picker's map: nearest pitch pre-selected, tap a pin to look, "Bu sahayı seç" to pick. */
export function PitchMap({ pitches, loc, onPick, details }: {
  pitches: Pitch[]; loc: LatLng; onPick: (p: Pitch) => void; details: (p: Pitch) => React.ReactNode;
}) {
  const map = useRef<MapView>(null);
  const [selected, setSelected] = useState<string>();
  const [cardH, setCardH] = useState(0);
  // Search/filters replace the list; fall back to the nearest result.
  const sel = pitches.find((p) => p.id === selected) ?? pitches[0];

  useEffect(() => {
    if (sel) map.current?.animateCamera({ center: { latitude: sel.lat, longitude: sel.lng } }, { duration: 300 });
  }, [sel]);

  return (
    <View style={styles.wrap}>
      <MapView
        ref={map}
        key={`${loc.lat},${loc.lng}`}
        style={StyleSheet.absoluteFill}
        initialRegion={{ latitude: loc.lat, longitude: loc.lng, latitudeDelta: 0.06, longitudeDelta: 0.06 }}
        userInterfaceStyle={currentScheme()}
        showsUserLocation
        showsPointsOfInterests={false}
        // Centre pins in the part of the map the card doesn't cover.
        mapPadding={{ top: 0, right: 0, bottom: cardH, left: 0 }}
      >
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
  card: { position: 'absolute', left: space.md, right: space.md, bottom: space.md, padding: space.md, borderRadius: radii.card, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: space.md },
}));
