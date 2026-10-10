import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker, type LatLng as MapLatLng } from 'react-native-maps';
import { colors, currentScheme, radii, themed } from '@/theme/tokens';
import type { LatLng } from '@/lib/location';
import { mapsAvailable } from '@/lib/maps';
import { LocationPicker as NoMapPicker } from './LocationPicker.web';

/**
 * A map with one pin: tap anywhere or drag the pin to move it. Follows `value` when it changes.
 * `readOnly`: a still preview (admin review).
 */
export function LocationPicker(props: Parameters<typeof NativeLocationPicker>[0]) {
  return mapsAvailable ? <NativeLocationPicker {...props} /> : <NoMapPicker />;
}

function NativeLocationPicker({ value, onChange, label, readOnly, height = 220 }: {
  value: LatLng; onChange?: (v: LatLng) => void; label: string; readOnly?: boolean; height?: number;
}) {
  const map = useRef<MapView>(null);
  const coord: MapLatLng = { latitude: value.lat, longitude: value.lng };
  useEffect(() => {
    map.current?.animateCamera({ center: { latitude: value.lat, longitude: value.lng } }, { duration: 250 });
  }, [value.lat, value.lng]);
  const set = (c: MapLatLng) => onChange?.({ lat: c.latitude, lng: c.longitude });
  return (
    <View style={[styles.wrap, { height }]} accessibilityLabel={label}>
      <MapView
        ref={map}
        style={StyleSheet.absoluteFill}
        initialRegion={{ ...coord, latitudeDelta: 0.01, longitudeDelta: 0.01 }}
        userInterfaceStyle={currentScheme()}
        showsUserLocation={!readOnly}
        scrollEnabled={!readOnly} zoomEnabled={!readOnly} rotateEnabled={false} pitchEnabled={false}
        onPress={readOnly ? undefined : (e) => set(e.nativeEvent.coordinate)}
      >
        <Marker coordinate={coord} draggable={!readOnly} onDragEnd={(e) => set(e.nativeEvent.coordinate)} pinColor={colors.accent} />
      </MapView>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { borderRadius: radii.card, overflow: 'hidden', borderWidth: 1, borderColor: colors.border, backgroundColor: colors.mapBg },
}));
