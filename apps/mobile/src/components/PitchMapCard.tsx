import { Linking, Platform, StyleSheet, View } from 'react-native';
import { colors, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatKm, pitchRating } from '@/lib/format';
import type { Pitch } from '@/lib/types';
import { Button } from './Button';
import type { IconName } from './Icon';
import { IconButton } from './IconButton';
import { T } from './T';

/** Google Maps everywhere; Apple Maps only where it is the phone's own map app. */
export function pitchMapUrls(p: Pick<Pitch, 'lat' | 'lng' | 'name'>) {
  return {
    google: `https://www.google.com/maps/search/?api=1&query=${p.lat}%2C${p.lng}`,
    apple: Platform.OS === 'ios' ? `https://maps.apple.com/?ll=${p.lat},${p.lng}&q=${encodeURIComponent(p.name)}` : null,
  };
}

/**
 * The selected pitch on a map (Keşfet's map, Maç kur's picker): rating, call, Google/Apple Maps and one
 * main action ("Bu sahada maç kur" / "Seç"). `onDetails` adds the info button to the full pitch page.
 */
export function PitchMapCard({ pitch: p, action, actionIcon = 'plus', actionA11y, onAction, onDetails, style }: {
  pitch: Pitch; action: string; actionIcon?: IconName; actionA11y?: string; onAction: () => void; onDetails?: () => void; style?: object;
}) {
  const r = pitchRating(p);
  const urls = pitchMapUrls(p);
  const meta = [formatKm(p.distanceKm), p.district || p.city || null,
    p.isPublic ? tr.create.publicShort : p.indoor ? tr.explore.indoorShort : tr.explore.outdoorShort].filter(Boolean).join(' · ');
  return (
    <View style={[styles.card, style]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="bodyBold" numberOfLines={1}>{p.name}</T>
          <T v="small" numberOfLines={1}>{meta}</T>
          <T v="smallBold" color={r ? colors.gold : colors.textMuted}>
            {!r ? tr.match.noPitchRating : r.google ? tr.pitch.googleRatingShort(r.text, r.count) : `★ ${r.text} (${r.count})`}
          </T>
        </View>
        {onDetails ? <IconButton icon="info" label={tr.pitch.detailsA11y(p.name)} onPress={onDetails} /> : null}
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        {p.phone ? <IconButton icon="phone" label={tr.admin.callPitch} onPress={() => Linking.openURL(`tel:${p.phone}`)} /> : null}
        <Button small variant="secondary" icon="map" label={tr.pitch.google} accessibilityLabel={tr.match.openGoogleMaps}
          onPress={() => Linking.openURL(urls.google)} style={{ flex: 1 }} />
        {urls.apple ? <Button small variant="secondary" icon="map" label={tr.pitch.apple} accessibilityLabel={tr.match.openAppleMaps}
          onPress={() => Linking.openURL(urls.apple!)} style={{ flex: 1 }} /> : null}
      </View>
      <Button small icon={actionIcon} label={action} accessibilityLabel={actionA11y} onPress={onAction} />
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  card: { padding: space.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, gap: 10 },
}));
