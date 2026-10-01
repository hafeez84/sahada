import { useState } from 'react';
import { View } from 'react-native';
import * as Location from 'expo-location';
import { useRouter } from 'expo-router';
import { Button, Field, Header, Screen, StickyBottomBar, Switch, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useAddPitch, useMyProfile } from '@/lib/queries';
import { setSelectedPitchId } from '@/lib/pitchSelection';
import { toE164 } from '@/lib/supabase';

export default function AddPitch() {
  const router = useRouter();
  const { data: profile } = useMyProfile();
  const addPitch = useAddPitch();
  const [name, setName] = useState('');
  const [district, setDistrict] = useState('');
  const [phone, setPhone] = useState('');
  const [indoor, setIndoor] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const phoneDigits = phone.replace(/\D/g, '');
  const valid = name.trim().length >= 3 && (phoneDigits.length === 0 || phoneDigits.length === 10) && !!profile;

  const submit = async () => {
    setError(null);
    setLocating(true);
    // The pitch is pinned where the user stands; without location there is nothing to pin.
    const { status } = await Location.requestForegroundPermissionsAsync();
    const pos = status === 'granted' ? await Location.getCurrentPositionAsync({}).catch(() => null) : null;
    setLocating(false);
    if (!pos) { setError(tr.create.addNeedsLocation); return; }
    addPitch.mutate(
      { name, district, phone: phoneDigits ? `+${toE164(phoneDigits)}` : '', indoor, city: profile!.city, lat: pos.coords.latitude, lng: pos.coords.longitude },
      {
        onSuccess: (id) => { setSelectedPitchId(id); router.dismissTo('/create'); },
        onError: () => setError(tr.create.addFailed),
      },
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={110} style={{ gap: space.md }}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.create.addPitch} />
        <Field sectionLabel label={tr.create.addName} placeholder={tr.create.addNamePlaceholder} value={name} onChangeText={setName} />
        <Field sectionLabel label={tr.create.addDistrict} placeholder={tr.create.addDistrictPlaceholder} value={district} onChangeText={setDistrict} />
        <Field sectionLabel label={tr.create.addPhone} placeholder={tr.auth.phonePlaceholder} value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={13} />
        <Switch label={tr.explore.indoor} value={indoor} onValueChange={setIndoor} />
        <T v="small">{tr.create.addLocationNote}</T>
        <T v="small">{tr.create.notListed}</T>
        {error ? <T v="smallBold" color={colors.accent}>{error}</T> : null}
      </Screen>
      <StickyBottomBar>
        <Button label={tr.create.addSubmit} disabled={!valid} loading={locating || addPitch.isPending} onPress={submit} />
      </StickyBottomBar>
    </View>
  );
}
