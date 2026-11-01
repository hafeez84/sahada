import { useState } from 'react';
import { Alert, Linking, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import * as WebBrowser from 'expo-web-browser';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, Chip, ChipRow, FavoriteButton, Field, Header, Icon, IconButton, InfoRow, Loading, MatchCard, pitchMapUrls, Screen, StatusChip, Switch, T } from '@/components';
import { colors, radii, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatKm, formatPhone, pitchRating } from '@/lib/format';
import { shownKm, useMyLocation } from '@/lib/location';
import { setSelectedPitchId } from '@/lib/pitchSelection';
import { useAdminAction, useFavoritePitches, useMatches, useMyProfile, usePitch, usePitchPhotos, useSetPitchAmenities, useSetPitchLiveUrl, useToggleFavoritePitch } from '@/lib/queries';
import { AMENITIES, type Amenity, type Pitch } from '@/lib/types';

const AMENITY_ICON = { shower: 'shower', locker: 'locker', parking: 'parking', cafe: 'cafe', boots: 'boots', wifi: 'wifi', camera: 'video' } as const;
const MAX_PHOTOS = 5;

/** A pitch's details: photos, address and maps, phone, facilities, matches here, players' rating (get_pitch). */
export default function PitchDetails() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loc = useMyLocation();
  const { data: p, isError, refetch } = usePitch(id, loc);
  const { data: favs = [] } = useFavoritePitches(loc);
  const toggleFav = useToggleFavoritePitch();
  const { data: me } = useMyProfile();
  const admin = useAdminAction();
  // ponytail: every open match filtered here; a per-pitch RPC if pitches get busy.
  const { data: matches = [] } = useMatches(loc, { allCities: true });
  const [viewing, setViewing] = useState<string | null>(null);

  // get_pitch returns null for a removed pitch or one still under review (an old link).
  if (p === null) {
    return (
      <Screen style={{ gap: 14 }}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} />
        <T v="muted">{tr.pitch.notFound}</T>
        <Button label={tr.match.findOther} onPress={() => router.dismissTo('/explore')} />
      </Screen>
    );
  }
  if (!p) return <Loading error={isError} onRetry={refetch} />;
  const manager = !!(p.iOwn || me?.isAdmin);
  const isFav = favs.some((f) => f.id === p.id);
  const here = matches.filter((m) => m.pitch.id === p.id).slice(0, 3);
  const r = pitchRating(p);
  const ratingLabel = !r ? tr.match.noPitchRating : r.google ? tr.pitch.googleRatingLong(r.text, r.count) : tr.match.pitchRatingLong(r.text, r.count);
  const { google, apple } = pitchMapUrls(p);

  return (
    <Screen style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back}
        right={<FavoriteButton on={isFav} label={isFav ? tr.favorites.fav(p.name) : tr.favorites.notFav(p.name)}
          onPress={() => !toggleFav.isPending && toggleFav.mutate({ pitchId: p.id, on: !isFav }, { onError: () => Alert.alert(tr.favorites.saveFailed) })} />} />
      {p.photos?.length || manager ? <Photos pitch={p} manager={manager} onOpen={setViewing} /> : null}
      <View style={{ gap: 4 }}>
        <T v="h1">{p.name}</T>
        <T v="small">{[p.district, p.city, formatKm(shownKm(loc, p.distanceKm))].filter(Boolean).join(' · ')}</T>
      </View>
      <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
        {p.liveUrl ? <StatusChip tone="live" icon="video" label={tr.pitch.live} /> : null}
        <StatusChip tone="light" icon={null} label={p.indoor ? tr.explore.indoor : tr.explore.outdoor} />
        <StatusChip tone="light" icon={null} label={tr.match.pitchFields(p.pitchCount)} />
        {p.isPublic ? <StatusChip tone="light" icon={null} label={tr.create.publicFree} /> : p.isPartner ? <StatusChip icon="shield" label={tr.explore.partner} /> : null}
        {p.verified === false ? <StatusChip tone="muted" icon={null} label={tr.create.unverified} /> : null}
      </View>
      {me?.isAdmin ? <Switch label={tr.admin.partner} value={p.isPartner} onValueChange={(v) => admin.mutate({ kind: 'partner', pitchId: p.id, partner: v }, { onError: () => Alert.alert(tr.admin.failed) })} /> : null}
      {p.liveUrl ? <Button icon="play" label={tr.match.watchLive} onPress={() => WebBrowser.openBrowserAsync(p.liveUrl!)} /> : null}
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}
        accessibilityLabel={ratingLabel}>
        {r ? <T v="h1" color={colors.gold} style={{ fontSize: 40, lineHeight: 42 }}>{r.text}</T> : null}
        <View style={{ gap: 4, flex: 1 }}>
          <View style={{ flexDirection: 'row', gap: 2 }}>
            {[1, 2, 3, 4, 5].map((n) => <Icon key={n} name="star" size={18} color={colors.gold} filled={!!r && n <= Math.round(r.avg)} />)}
          </View>
          <T v="small">{ratingLabel}</T>
        </View>
      </Card>
      <Card style={{ gap: space.md }}>
        <InfoRow icon="pin"><T v="body" style={{ fontSize: 14 }}>{p.address || `${p.district}, ${p.city}`}</T></InfoRow>
        {p.phone ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Icon name="phone" size={17} color={colors.textMuted} />
            <T v="body" style={{ flex: 1, fontSize: 14 }}>{formatPhone(p.phone)}</T>
            <IconButton icon="chat" label={tr.pitch.whatsappA11y(p.name)} onPress={() => Linking.openURL(`https://wa.me/${p.phone.replace(/\D/g, '')}`)} />
            <IconButton icon="phone" label={tr.admin.callPitch} onPress={() => Linking.openURL(`tel:${p.phone}`)} />
          </View>
        ) : null}
      </Card>
      <Amenities pitch={p} manager={manager} />
      <View style={{ gap: space.sm }}>
        <T v="kicker">{tr.pitch.upcoming}</T>
        {here.length ? here.map((m) => <MatchCard key={m.id} match={{ ...m, pitch: { ...m.pitch, distanceKm: shownKm(loc, m.pitch.distanceKm) } }} onPress={() => router.push(`/match/${m.id}`)} />)
          : <T v="small" color={colors.textMuted}>{tr.pitch.noUpcoming}</T>}
        <Button variant="secondary" icon="plus" label={tr.pitch.createHere} onPress={() => { setSelectedPitchId(p.id); router.push('/create'); }} />
      </View>
      <Button variant="secondary" icon="map" label={tr.match.openGoogleMaps} onPress={() => Linking.openURL(google)} />
      {apple ? <Button variant="secondary" icon="map" label={tr.match.openAppleMaps} onPress={() => Linking.openURL(apple)} /> : null}
      {manager ? <LiveUrlEditor pitch={p} /> : null}
      <T v="small" color={colors.textMuted} style={{ textDecorationLine: 'underline', textAlign: 'center', marginTop: space.sm }} accessibilityRole="button"
        onPress={() => router.push(`/report-pitch/${p.id}`)}>{tr.reportPitch.link}</T>
      <Modal visible={!!viewing} transparent animationType="fade" onRequestClose={() => setViewing(null)}>
        <Pressable accessibilityRole="button" accessibilityLabel={tr.chat.photoClose} onPress={() => setViewing(null)} style={{ flex: 1, backgroundColor: colors.bg }}>
          <Image source={viewing ? { uri: viewing } : undefined} style={StyleSheet.absoluteFill} contentFit="contain" />
        </Pressable>
      </Modal>
    </Screen>
  );
}

/** Up to 5 photos everyone sees; owners and admins add and remove them here (storage re-checks who may). */
function Photos({ pitch, manager, onOpen }: { pitch: Pitch; manager: boolean; onOpen: (url: string) => void }) {
  const { add, remove } = usePitchPhotos(pitch.id);
  const photos = pitch.photos ?? [];
  const pick = async () => {
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: MAX_PHOTOS - photos.length, quality: 1 });
    if (!r.canceled) add.mutate(r.assets.slice(0, MAX_PHOTOS - photos.length));
  };
  return (
    <View style={{ gap: space.sm }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {photos.map((url, i) => (
          <View key={url}>
            <Pressable accessibilityRole="imagebutton" accessibilityLabel={tr.pitch.photoN(i + 1)} onPress={() => onOpen(url)}>
              <Image source={{ uri: url }} style={styles.photo} contentFit="cover" transition={150} />
            </Pressable>
            {manager ? (
              <Pressable accessibilityRole="button" accessibilityLabel={tr.pitch.removePhoto(i + 1)} hitSlop={12} style={styles.remove}
                onPress={() => Alert.alert(tr.pitch.removePhotoTitle, undefined, [
                  { text: tr.common.cancel, style: 'cancel' },
                  { text: tr.pitch.removePhotoConfirm, style: 'destructive', onPress: () => remove.mutate(url) },
                ])}>
                <Icon name="x" size={16} color={colors.text} />
              </Pressable>
            ) : null}
          </View>
        ))}
        {manager && photos.length < MAX_PHOTOS ? (
          <Pressable accessibilityRole="button" accessibilityLabel={tr.pitch.addPhoto} onPress={pick} disabled={add.isPending}
            style={[styles.photo, styles.add]}>
            <Icon name="image" size={26} color={colors.accent} />
            <T v="small">{add.isPending ? '…' : tr.pitch.addPhoto}</T>
          </Pressable>
        ) : null}
      </ScrollView>
      {manager ? <T v="small" color={add.isError || remove.isError ? colors.danger : colors.textMuted}>{add.isError ? tr.pitch.photoError : remove.isError ? tr.pitch.photoRemoveError : tr.pitch.photosNote}</T> : null}
    </View>
  );
}

/** "Tesis özellikleri": chips for everyone; owners and admins switch to edit mode. */
function Amenities({ pitch, manager }: { pitch: Pitch; manager: boolean }) {
  const save = useSetPitchAmenities();
  const [draft, setDraft] = useState<Amenity[] | null>(null);
  const list = AMENITIES.filter((a) => pitch.amenities?.includes(a));
  const toggle = (a: Amenity) => setDraft(draft!.includes(a) ? draft!.filter((x) => x !== a) : [...draft!, a]);
  return (
    <View style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <T v="kicker">{tr.pitch.amenitiesTitle}</T>
        {manager && !draft ? (
          <T v="smallBold" color={colors.accent} style={{ textDecorationLine: 'underline', paddingVertical: space.sm }} accessibilityRole="button"
            accessibilityLabel={tr.pitch.editAmenitiesA11y} onPress={() => setDraft(list)}>{tr.pitch.editAmenities}</T>
        ) : null}
      </View>
      {draft ? (
        <>
          <ChipRow wrap>
            {AMENITIES.map((a) => <Chip key={a} label={tr.pitch.amenities[a]} icon={AMENITY_ICON[a]} selected={draft.includes(a)} onPress={() => toggle(a)} />)}
          </ChipRow>
          {save.isError ? <T v="smallBold" color={colors.danger}>{tr.pitch.amenitiesError}</T> : null}
          <Button small label={tr.pitch.amenitiesSave} loading={save.isPending}
            onPress={() => save.mutate({ pitchId: pitch.id, amenities: draft }, { onSuccess: () => setDraft(null) })} />
        </>
      ) : list.length ? (
        <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
          {list.map((a) => <StatusChip key={a} tone="light" icon={AMENITY_ICON[a]} label={tr.pitch.amenities[a]} />)}
        </View>
      ) : <T v="small" color={colors.textMuted}>{tr.pitch.noAmenities}</T>}
    </View>
  );
}

/** Owners and admins set the "Canlı izle" link here; the server re-checks who may. */
function LiveUrlEditor({ pitch }: { pitch: Pitch }) {
  const save = useSetPitchLiveUrl();
  const [url, setUrl] = useState(pitch.liveUrl ?? '');
  const ok = !url.trim() || /^https:\/\/\S+$/.test(url.trim());
  return (
    <Card style={{ gap: space.sm }}>
      <Field sectionLabel label={tr.match.liveUrl} value={url} onChangeText={(v) => { setUrl(v); save.reset(); }}
        placeholder="https://" autoCapitalize="none" autoCorrect={false} keyboardType="url" maxLength={300} />
      <T v="small" color={ok && !save.isError ? colors.textMuted : colors.danger}>{ok && !save.isError ? tr.match.liveUrlNote : tr.match.liveUrlInvalid}</T>
      <Button small variant="secondary" icon={save.isSuccess ? 'check' : undefined} label={save.isSuccess ? tr.match.liveUrlSaved : tr.match.liveUrlSave}
        disabled={!ok || url.trim() === (pitch.liveUrl ?? '')} loading={save.isPending} onPress={() => save.mutate({ pitchId: pitch.id, url })} />
    </Card>
  );
}

const styles = themed(() => StyleSheet.create({
  photo: { width: 220, height: 140, borderRadius: radii.md },
  add: { borderWidth: 1, borderStyle: 'dashed', borderColor: colors.accent, alignItems: 'center', justifyContent: 'center', gap: 6, width: 140 },
  remove: { position: 'absolute', top: 6, right: 6, width: 28, height: 28, borderRadius: 14, backgroundColor: colors.panel, alignItems: 'center', justifyContent: 'center' },
}));
