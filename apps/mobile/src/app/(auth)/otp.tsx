import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Header, InfoRow, OtpInput, Screen, StickyBottomBar, T } from '@/components';
import { colors, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { supabase, toE164 } from '@/lib/supabase';

function mask(digits?: string) {
  const d = digits && digits.length === 10 ? digits : '5320000047';
  return `+90 ${d.slice(0, 3)} ••• •• ${d.slice(8)}`;
}

export default function OtpVerify() {
  const router = useRouter();
  const { phone, marketing } = useLocalSearchParams<{ phone?: string; marketing?: string }>();
  const [code, setCode] = useState('');
  const [left, setLeft] = useState(42);

  useEffect(() => {
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const verify = async () => {
    if (!phone) return;
    setBusy(true);
    setError(null);
    const e164 = toE164(phone);
    const { data, error: verifyError } = await supabase.auth.verifyOtp({ phone: e164, token: code, type: 'sms' });

    if (verifyError) {
      // Three wrong codes lock the number for 10 minutes; the server owns the counter.
      const { data: seconds } = await supabase.rpc('otp_record_failure', { p_phone: e164 });
      setBusy(false);
      setCode('');
      setError(seconds && seconds > 0 ? tr.auth.otpLockedOut : tr.auth.otpWrong);
      return;
    }

    await supabase.rpc('otp_clear', { p_phone: e164 });

    // Sign-up creates the auth user here, so a missing profile means onboarding is unfinished.
    const { data: profile } = await supabase
      .from('profiles').select('id').eq('id', data.session!.user.id).is('deleted_at', null).maybeSingle();
    setBusy(false);
    if (profile) router.replace('/explore');
    else router.replace({ pathname: '/profile-setup', params: { marketing: marketing ?? '0' } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen pad={sizes.authPad} bottomSpace={110}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} />
        <T v="h1">{tr.auth.otpTitle}</T>
        <T v="muted">
          {tr.auth.otpIntro(mask(phone))}{' '}
          <T v="bodyBold" color={colors.accent} onPress={() => router.back()} accessibilityRole="link">{tr.auth.changeNumber}</T>
        </T>
        <OtpInput value={code} onChange={setCode} label={tr.auth.otpA11y} />
        <InfoRow icon="clock">
          {left > 0 ? (
            <T v="muted" style={{ fontSize: 14 }}>{tr.auth.resendIn} <T v="bodyBold" style={{ fontSize: 14 }}>0:{String(left).padStart(2, '0')}</T></T>
          ) : (
            <T v="bodyBold" color={colors.accent} onPress={() => setLeft(60)} accessibilityRole="button">{tr.auth.resend}</T>
          )}
        </InfoRow>
        <T v="bodySemi" style={{ fontSize: 14, textDecorationLine: 'underline' }} accessibilityRole="link">{tr.auth.voiceCall}</T>
        {error ? <T v="smallBold" color={colors.accent}>{error}</T> : null}
        <View style={{ marginTop: space.sm }}>
          <InfoRow icon="info"><T v="small">{tr.auth.lockoutNote}</T></InfoRow>
        </View>
      </Screen>
      <StickyBottomBar>
        <Button label={tr.auth.verify} disabled={code.length < 6} loading={busy} onPress={verify} />
      </StickyBottomBar>
    </View>
  );
}
