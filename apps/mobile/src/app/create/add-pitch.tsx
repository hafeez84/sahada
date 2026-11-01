import { useDeferredValue, useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { askAnotherPitch, Button, Card, Field, FieldNames, fieldLabelsOf, fieldLabelsValid, Header, Screen, StickyBottomBar, Switch, T } from '@/components';
import { LocationPicker } from '@/components/LocationPicker';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FALLBACK_CENTER, shownKm, useMyLocation, type LatLng } from '@/lib/location';
import { formatKm, pitchNameQuery } from '@/lib/format';
import { setSelectedPitchId } from '@/lib/pitchSelection';
import { useAddPitch, useClaimPitch, useMyProfile, usePitchSearch } from '@/lib/queries';
import { toE164 } from '@/lib/supabase';

/** "Cadde No, Mahalle, İlçe" from a reverse-geocode hit; empty parts dropped. */
const addressOf = (a: Location.LocationGeocodedAddress) =>
  [[a.street ?? a.name, a.streetNumber].filter(Boolean).join(' '), a.district, a.subregion].filter(Boolean).join(', ');

export default function AddPitch() {
  const router = useRouter();
  // owner=1: opened from Profil → Sahalarım; the new pitch is claimed for me as well.
  // onboarding=1: pushed from the sign-up owner step (settings/claim), which stays underneath.
  const { owner, onboarding } = useLocalSearchParams<{ owner?: string; onboarding?: string }>();
  const [fields, setFields] = useState(['']);
  const { data: profile } = useMyProfile();
  const addPitch = useAddPitch();
  const claim = useClaimPitch();
  const here = useMyLocation();
  const [name, setName] = useState('');
  const [district, setDistrict] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  // The pin starts where I am; tapping the map, dragging the pin or finding the address moves it.
  const [pin, setPin] = useState<LatLng>();
  const [address, setAddress] = useState('');
  const [addressTyped, setAddressTyped] = useState(false);
  const [finding, setFinding] = useState(false);
  const [phone, setPhone] = useState('');
  const [indoor, setIndoor] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const at = pin ?? here;
  // Already listed? Same distinctive name in my city, or anything within 150 m of the pin.
  const nameQ = useDeferredValue(pitchNameQuery(name));
  const { data: nearest = [] } = usePitchSearch(at);
  const { data: byName = [] } = usePitchSearch(at, { q: nameQ || undefined });
  const dups = [...(nameQ ? byName.slice(0, 3) : []), ...nearest.filter((p) => p.distanceKm <= 0.15)]
    .filter((p, i, all) => all.findIndex((x) => x.id === p.id) === i).slice(0, 3);
  // People write landlines as 0422 …; the leading 0 is not part of the 10 digits.
  const phoneDigits = phone.replace(/\D/g, '').replace(/^0/, '');
  const e164 = phoneDigits.length === 10 ? `+${toE164(phoneDigits)}` : undefined;
  // Public pitches need no phone; others need one (admins call it before approving).
  const valid = name.trim().length >= 3 && (isPublic || !!e164) && !!profile && (owner !== '1' || fieldLabelsValid(fields));

  // The pin's spot fills in the address (and district) unless the user typed their own: where I
  // stand when the screen opens (people often add the pitch they're at), then wherever it moves.
  const fillAddress = (next: LatLng) =>
    Location.reverseGeocodeAsync({ latitude: next.lat, longitude: next.lng })
      .then(([a]) => {
        if (!a) return;
        if (!addressTyped) setAddress(addressOf(a));
        if (!district.trim() && (a.district || a.subregion)) setDistrict(a.district ?? a.subregion ?? '');
      })
      .catch(() => {});
  const movePin = (next: LatLng) => { setPin(next); fillAddress(next); };
  useEffect(() => {
    if (!pin && here !== FALLBACK_CENTER) fillAddress(here);
  }, [here]); // eslint-disable-line react-hooks/exhaustive-deps -- once, when my position arrives
  const findAddress = async () => {
    setError(null);
    setFinding(true);
    const hits = await Location.geocodeAsync(`${address}, ${profile?.city ?? ''}, Türkiye`).catch(() => []);
    setFinding(false);
    if (!hits[0]) { setError(tr.create.addressNotFound); return; }
    setPin({ lat: hits[0].latitude, lng: hits[0].longitude });
  };

  const submit = () => {
    setError(null);
    addPitch.mutate(
      { name, district, address, phone: isPublic ? '' : e164!, indoor, isPublic, lat: at.lat, lng: at.lng },
      {
        onSuccess: (id) => {
          // Hidden from everyone, the adder too, until an admin approves it (0031).
          if (owner !== '1') { Alert.alert(tr.create.addSent); router.back(); return; }
          claim.mutate({ pitchId: id, note: tr.owner.addedByMe, fieldLabels: fieldLabelsOf(fields) }, {
            onSuccess: () => {
              if (onboarding !== '1') { Alert.alert(tr.owner.claimSent); router.back(); return; }
              askAnotherPitch(() => router.back(), () => router.replace('/permissions?next=owner'));
            },
            onError: (e) => setError((tr.owner.errors as Record<string, string>)[e.message] ?? tr.owner.claimFailed),
          });
        },
        onError: (e) => setError(e.message === 'invalid_phone' ? tr.create.invalidPhone : tr.create.addErrors[e.message] ?? tr.create.addFailed),
      },
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={110} style={{ gap: space.md }}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.create.addPitch} />
        <Switch label={tr.create.publicToggle} value={isPublic} onValueChange={setIsPublic} />
        {isPublic ? <T v="small">{tr.create.publicNote}</T> : null}
        <Field sectionLabel label={tr.create.addName} placeholder={tr.create.addNamePlaceholder} value={name} onChangeText={setName} />
        {dups.length ? (
          <Card style={{ gap: space.sm, borderColor: colors.accent }}>
            <T v="bodyBold">{tr.create.dupTitle}</T>
            <T v="small">{owner === '1' ? tr.create.dupOwnerNote : tr.create.dupNote}</T>
            {dups.map((p) => (
              <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <View style={{ flex: 1 }}>
                  <T v="bodySemi">{p.name}</T>
                  <T v="small">{[p.district, formatKm(shownKm(at, p.distanceKm))].filter(Boolean).join(' · ')}</T>
                </View>
                {owner === '1' ? (
                  <Button small variant="secondary" label={tr.create.dupClaim} accessibilityLabel={tr.create.dupClaimA11y(p.name)}
                    onPress={() => router.replace(`/settings/claim?pitchId=${p.id}&name=${encodeURIComponent(p.name)}${onboarding === '1' ? '&onboarding=1' : ''}`)} />
                ) : (
                  <Button small variant="secondary" label={tr.create.dupPick} accessibilityLabel={tr.create.dupPickA11y(p.name)}
                    onPress={() => { setSelectedPitchId(p.id); router.dismissTo('/create'); }} />
                )}
              </View>
            ))}
          </Card>
        ) : null}
        <Field sectionLabel label={tr.create.addDistrict} placeholder={tr.create.addDistrictPlaceholder} value={district} onChangeText={setDistrict} />

        <T v="label">{tr.create.location}</T>
        <T v="small">{tr.create.locationNote}</T>
        <LocationPicker value={at} onChange={movePin} label={tr.create.locationA11y} />
        <Field label={tr.create.address} placeholder={tr.create.addressPlaceholder} value={address} multiline
          onChangeText={(v) => { setAddress(v); setAddressTyped(true); }} />
        <Button small variant="secondary" icon="search" label={tr.create.findAddress} disabled={address.trim().length < 5} loading={finding} onPress={findAddress} />

        {isPublic ? null : (
          <>
            <Field sectionLabel label={tr.create.addPhone} placeholder={tr.auth.phonePlaceholder} value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={13} />
            {/* Too many digits keeps the button disabled; say why. */}
            {phoneDigits.length > 10 ? <T v="small" color={colors.danger}>{tr.create.invalidPhone}</T> : null}
          </>
        )}
        <Switch label={tr.explore.indoor} value={indoor} onValueChange={setIndoor} />
        {owner === '1' ? <FieldNames value={fields} onChange={setFields} /> : null}
        <T v="small">{tr.create.notListed}</T>
        {error ? <T v="smallBold" color={colors.danger}>{error}</T> : null}
      </Screen>
      <StickyBottomBar>
        <Button label={tr.create.addSubmit} disabled={!valid} loading={addPitch.isPending || claim.isPending} onPress={submit} />
      </StickyBottomBar>
    </View>
  );
}
