import { Linking, Platform, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, FavoriteButton, Header, Icon, IconButton, InfoRow, Loading, Screen, StatusChip, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatKm, formatPhone } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { useFavoritePitches, usePitch, useToggleFavoritePitch } from '@/lib/queries';

/** A pitch's details: address and maps, phone, fields, players' rating (get_pitch). */
export default function PitchDetails() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loc = useMyLocation();
  const { data: p, isError, refetch } = usePitch(id, loc);
  const { data: favs = [] } = useFavoritePitches(loc);
  const toggleFav = useToggleFavoritePitch();

  if (!p) return <Loading error={isError} onRetry={refetch} />;
  const isFav = favs.some((f) => f.id === p.id);
  const avg = p.ratingCount && p.ratingAvg != null ? p.ratingAvg.toFixed(1).replace('.', ',') : null;
  // Coordinates are on every pitch; Apple Maps only where it is the phone's own map app.
  const google = `https://www.google.com/maps/search/?api=1&query=${p.lat}%2C${p.lng}`;
  const apple = `https://maps.apple.com/?ll=${p.lat},${p.lng}&q=${encodeURIComponent(p.name)}`;

  return (
    <Screen style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back}
        right={<FavoriteButton on={isFav} label={isFav ? tr.favorites.fav(p.name) : tr.favorites.notFav(p.name)}
          onPress={() => toggleFav.mutate({ pitchId: p.id, on: !isFav })} />} />
      <View style={{ gap: 4 }}>
        <T v="h1">{p.name}</T>
        <T v="small">{[p.district, p.city, formatKm(p.distanceKm)].filter(Boolean).join(' · ')}</T>
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
        <StatusChip tone="light" icon={null} label={p.indoor ? tr.explore.indoor : tr.explore.outdoor} />
        <StatusChip tone="light" icon={null} label={tr.match.pitchFields(p.pitchCount)} />
        {p.isPublic ? <StatusChip tone="light" icon={null} label={tr.create.publicFree} /> : p.isPartner ? <StatusChip label={tr.match.autoBooking} /> : null}
        {p.verified === false ? <StatusChip tone="muted" icon={null} label={tr.create.unverified} /> : null}
      </View>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}
        accessibilityLabel={avg ? tr.match.pitchRatingLong(avg, p.ratingCount!) : tr.match.noPitchRating}>
        {avg ? <T v="h1" color={colors.gold} style={{ fontSize: 40, lineHeight: 42 }}>{avg}</T> : null}
        <View style={{ gap: 4, flex: 1 }}>
          <View style={{ flexDirection: 'row', gap: 2 }}>
            {[1, 2, 3, 4, 5].map((n) => <Icon key={n} name="star" size={18} color={colors.gold} filled={!!avg && n <= Math.round(p.ratingAvg!)} />)}
          </View>
          <T v="small">{avg ? tr.match.pitchRatingLong(avg, p.ratingCount!) : tr.match.noPitchRating}</T>
        </View>
      </Card>
      <Card style={{ gap: space.md }}>
        <InfoRow icon="pin"><T v="body" style={{ fontSize: 14 }}>{p.address || `${p.district}, ${p.city}`}</T></InfoRow>
        {p.phone ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="phone" size={17} color={colors.textMuted} />
            <T v="body" style={{ flex: 1, fontSize: 14 }}>{formatPhone(p.phone)}</T>
            <IconButton icon="phone" label={tr.admin.callPitch} onPress={() => Linking.openURL(`tel:${p.phone}`)} />
          </View>
        ) : null}
      </Card>
      <Button variant="secondary" icon="map" label={tr.match.openGoogleMaps} onPress={() => Linking.openURL(google)} />
      {Platform.OS === 'ios' ? <Button variant="secondary" icon="map" label={tr.match.openAppleMaps} onPress={() => Linking.openURL(apple)} /> : null}
      <T v="small" color={colors.textMuted} style={{ textDecorationLine: 'underline', textAlign: 'center', marginTop: space.sm }} accessibilityRole="button"
        onPress={() => router.push(`/report-pitch/${p.id}`)}>{tr.reportPitch.link}</T>
    </Screen>
  );
}
