import { StyleSheet, View } from 'react-native';
import { Marker, type Region } from 'react-native-maps';
import { colors, radii, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import type { MapBox, MapCell } from '@/lib/queries';
import type { Pitch } from '@/lib/types';
import { Icon } from './Icon';
import { T } from './T';

// Zoomed out past ~9 km of map height, pitches group into count bubbles (about 8 rows of cells on screen).
const CLUSTER_ABOVE = 0.08;

/** The visible area for map_pitches, rounded so small pans reuse the cached query. */
export function boxOf(r: Region): MapBox {
  const round = (n: number) => Math.round(n * 1000) / 1000;
  const cell = r.latitudeDelta > CLUSTER_ABOVE ? Number((r.latitudeDelta / 8).toPrecision(2)) : 0;
  return {
    minLat: round(r.latitude - r.latitudeDelta / 2), maxLat: round(r.latitude + r.latitudeDelta / 2),
    minLng: round(r.longitude - r.longitudeDelta / 2), maxLng: round(r.longitude + r.longitudeDelta / 2), cell,
  };
}

/** Map pins for map_pitches cells (Keşfet's map, Maç kur's picker): one pin per pitch, or a count bubble to zoom into. */
export function PitchMarkers({ cells, selectedId, onSelect, onCluster }: {
  cells: MapCell[]; selectedId?: string; onSelect: (p: Pitch) => void; onCluster: (lat: number, lng: number) => void;
}) {
  return (
    <>
      {cells.map((c) => {
        if (!c.pitch) {
          return (
            <Marker key={`${c.lat},${c.lng},${c.n}`} coordinate={{ latitude: c.lat, longitude: c.lng }} tracksViewChanges={false}
              onPress={() => onCluster(c.lat, c.lng)} accessibilityLabel={tr.explore.clusterA11y(c.n)}>
              <View accessible accessibilityRole="button" accessibilityLabel={tr.explore.clusterA11y(c.n)} style={[styles.cluster, c.n >= 100 && styles.clusterBig]}>
                <T v="smallBold" color={colors.text} style={{ fontSize: 13 }}>{c.n}</T>
              </View>
            </Marker>
          );
        }
        const p = c.pitch;
        const on = p.id === selectedId;
        // Re-keyed on selection: with tracksViewChanges off, a marker only redraws when it remounts.
        return (
          <Marker key={`${p.id}:${on}`} coordinate={{ latitude: c.lat, longitude: c.lng }} tracksViewChanges={false} zIndex={on ? 1 : 0}
            onPress={() => onSelect(p)} accessibilityLabel={p.name}>
            <View accessible accessibilityRole="button" accessibilityLabel={p.isPartner ? `${p.name}, ${tr.explore.partner}` : p.name} accessibilityState={{ selected: on }}
              style={[styles.pitch, p.isPartner && styles.partner, on && styles.pitchOn]}>
              <Icon name={p.isPartner && !on ? 'shield' : 'pin'} size={on ? 18 : 14} color={on ? colors.onAccent : p.isPartner ? colors.gold : colors.accent} />
            </View>
          </Marker>
        );
      })}
    </>
  );
}

const styles = themed(() => StyleSheet.create({
  pitch: { width: 26, height: 26, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center' },
  // Partner pitches (10l): a gold ring and shield, so they stand out on the map.
  partner: { borderWidth: 2, borderColor: colors.gold },
  pitchOn: { width: 36, height: 36, backgroundColor: colors.accent, borderWidth: 3, borderColor: colors.text },
  cluster: { minWidth: 34, height: 34, paddingHorizontal: 8, borderRadius: radii.pill, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.cardGoldA, alignItems: 'center', justifyContent: 'center' },
  clusterBig: { minWidth: 44, height: 44 },
}));
