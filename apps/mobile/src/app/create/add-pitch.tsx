import { useState } from 'react';
import { Alert, View } from 'react-native';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Field, Header, InfoRow, OtpInput, Screen, StickyBottomBar, Switch, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useAddPitch, useClaimPitch, useMyProfile, usePitchPhoneOtp } from '@/lib/queries';
import { toE164 } from '@/lib/supabase';

type OtpErr = keyof typeof tr.create.otpErrors;
const otpError = (e: Error) => tr.create.otpErrors[e.message as OtpErr] ?? tr.create.otpErrors.generic;

export default function AddPitch() {
  const router = useRouter();
  // owner=1: opened from Profil → Sahalarım; the new pitch is claimed for me instead of picked for a match.
  const { owner } = useLocalSearchParams<{ owner?: string }>();
  const { data: profile } = useMyProfile();
  const addPitch = useAddPitch();
  const claim = useClaimPitch();
  const otp = usePitchPhoneOtp();
  const [name, setName] = useState('');
  const [district, setDistrict] = useState('');
  const [phone, setPhone] = useState('');
  const [indoor, setIndoor] = useState(false);
  // The phone the code was sent to / verified for; editing the number starts over.
  const [sentTo, setSentTo] = useState<string>();
  const [verified, setVerified] = useState<string>();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  // People write landlines as 0422 …; the leading 0 is not part of the 10 digits.
  const phoneDigits = phone.replace(/\D/g, '').replace(/^0/, '');
  const e164 = phoneDigits.length === 10 ? `+${toE164(phoneDigits)}` : undefined;
  const isVerified = !!e164 && verified === e164;
  const codeSent = !!e164 && sentTo === e164 && !isVerified;
  const valid = name.trim().length >= 3 && isVerified && !!profile;

  const send = () => {
    if (!e164) return;
    setError(null);
    setCode('');
    otp.mutate({ action: 'send', phone: e164 }, { onSuccess: () => setSentTo(e164), onError: (e) => setError(otpError(e)) });
  };
  const check = (c = code) => {
    if (!e164) return;
    setError(null);
    otp.mutate({ action: 'check', phone: e164, code: c }, { onSuccess: () => setVerified(e164), onError: (e) => setError(otpError(e)) });
  };
  // Like the sign-in code screen: the 6th digit submits.
  const onCode = (v: string) => { setCode(v); if (v.length === 6) check(v); };

  const submit = async () => {
    if (!e164) return;
    setError(null);
    setLocating(true);
    // The pitch is pinned where the user stands; without location there is nothing to pin.
    const { status } = await Location.requestForegroundPermissionsAsync();
    const pos = status === 'granted' ? await Location.getCurrentPositionAsync({}).catch(() => null) : null;
    setLocating(false);
    if (!pos) { setError(tr.create.addNeedsLocation); return; }
    addPitch.mutate(
      { name, district, phone: e164, indoor, lat: pos.coords.latitude, lng: pos.coords.longitude },
      {
        onSuccess: (id) => {
          // Hidden from everyone, the adder too, until an admin approves it (0031).
          if (owner !== '1') { Alert.alert(tr.create.addSent); router.back(); return; }
          claim.mutate({ pitchId: id, note: tr.owner.addedByMe }, {
            onSuccess: () => { Alert.alert(tr.owner.claimSent); router.back(); },
            onError: () => setError(tr.owner.claimFailed),
          });
        },
        onError: (e) => setError(e.message.includes('phone_not_verified') ? tr.create.otpErrors.phone_not_verified : tr.create.addFailed),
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
        {isVerified ? (
          <InfoRow icon="check" color={colors.success}><T v="bodySemi" color={colors.success}>{tr.create.phoneVerified}</T></InfoRow>
        ) : codeSent ? (
          <>
            <T v="small">{tr.create.codeSent}</T>
            <OtpInput value={code} onChange={onCode} label={tr.create.codeA11y} />
            <Button label={tr.create.verifyCode} disabled={code.length !== 6} loading={otp.isPending} onPress={() => check()} />
            <T v="bodySemi" color={colors.textMuted} style={{ textAlign: 'center', textDecorationLine: 'underline' }} accessibilityRole="button" onPress={send}>{tr.create.resendCode}</T>
          </>
        ) : (
          <>
            <T v="small">{tr.create.phoneNeedsVerify}</T>
            <Button variant="secondary" label={tr.create.sendCode} disabled={!e164} loading={otp.isPending} onPress={send} />
          </>
        )}
        <Switch label={tr.explore.indoor} value={indoor} onValueChange={setIndoor} />
        <T v="small">{tr.create.addLocationNote}</T>
        <T v="small">{tr.create.notListed}</T>
        {error ? <T v="smallBold" color={colors.accent}>{error}</T> : null}
      </Screen>
      <StickyBottomBar>
        <Button label={tr.create.addSubmit} disabled={!valid} loading={locating || addPitch.isPending || claim.isPending} onPress={submit} />
      </StickyBottomBar>
    </View>
  );
}
