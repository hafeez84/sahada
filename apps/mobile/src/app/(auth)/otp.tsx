import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { Button, Header, InfoRow, OtpInput, Screen, StickyBottomBar, T } from '@/components';
import { colors, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { authErrorText, sendOtp, takeHref } from '@/lib/auth';
import { startRoute } from '@/lib/mode';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';
import { supabase, toE164 } from '@/lib/supabase';

function mask(digits?: string) {
  const d = digits && digits.length === 10 ? digits : '5320000047';
  return `+90 ${d.slice(0, 3)} ••• •• ${d.slice(8)}`;
}

const RESEND_AFTER = 180;
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export default function OtpVerify() {
  const router = useRouter();
  const { phone, marketing } = useLocalSearchParams<{ phone?: string; marketing?: string }>();
  const [code, setCode] = useState('');
  // No voice-call fallback: after 3 minutes a new SMS can be requested.
  const [left, setLeft] = useState(RESEND_AFTER);
  const [resending, setResending] = useState(false);

  useEffect(() => {
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);

  // Same server gate as the phone screen (daily cap, lockout), then a fresh SMS.
  const resend = async () => {
    if (!phone || resending) return;
    setError(null);
    setResending(true);
    const sendError = await sendOtp(toE164(phone));
    setResending(false);
    if (sendError) { setError(sendError); return; }
    setCode('');
    setResent(true);
    setLeft(RESEND_AFTER);
  };

  const verify = async () => {
    if (!phone) return;
    setBusy(true);
    setError(null);
    setResent(false);
    const e164 = toE164(phone);
    const { data, error: verifyError } = await supabase.auth.verifyOtp({ phone: e164, token: code, type: 'sms' });

    if (verifyError) {
      // Three wrong codes lock the number for 10 minutes; the server owns the counter. A dropped
      // connection or a rate limit is not a wrong code and must not count toward it.
      const counts = !isAuthRetryableFetchError(verifyError) && !verifyError.code?.startsWith('over_');
      const seconds = counts ? (await supabase.rpc('otp_record_failure', { p_phone: e164 })).data : 0;
      setBusy(false);
      setCode('');
      setError(seconds && seconds > 0 ? tr.auth.otpLockedOut(seconds) : authErrorText(verifyError, tr.auth.otpWrong));
      return;
    }

    await supabase.rpc('otp_clear', { p_phone: e164 });

    // Sign-up creates the auth user here, so a missing or unfinished profile (same rule as useAuthState)
    // means onboarding is unfinished; it resumes at the city step.
    const { data: profile, error: profileError } = await supabase
      .from('profiles').select('birth_year, is_player').eq('id', data.session!.user.id).is('deleted_at', null).maybeSingle();
    setBusy(false);
    // The sign-in screens go; nothing to go back to.
    if (router.canDismiss()) router.dismissAll();
    // Signed in but the profile read failed (connection): let launch routing decide, never restart sign-up.
    if (profileError) { router.replace('/'); return; }
    // Returning users land where launch would send them (pitch admins in owner mode, 10m), then on the
    // link they opened signed out, if any.
    if (profile && (profile.birth_year != null || profile.is_player === false)) {
      const next = takeHref();
      startRoute().catch(() => '/explore' as const).then((r) => { router.replace(r); if (next) router.push(next as Href); });
    } else router.replace({ pathname: '/city', params: { marketing: marketing ?? '0' } });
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
        <OtpInput value={code} onChange={(v) => { setCode(v); setError(null); }} label={tr.auth.otpA11y} />
        <InfoRow icon="clock">
          {left > 0 ? (
            <T v="muted" style={{ fontSize: 14 }}>{tr.auth.resendIn} <T v="bodyBold" style={{ fontSize: 14 }}>{clock(left)}</T></T>
          ) : (
            <Pressable accessibilityRole="button" accessibilityLabel={tr.auth.resend} accessibilityState={{ busy: resending }} hitSlop={12} onPress={resend}>
              <T v="bodyBold" color={colors.accent}>{tr.auth.resend}</T>
            </Pressable>
          )}
        </InfoRow>
        {error ? <T v="smallBold" color={colors.danger}>{error}</T> : resent ? <T v="smallBold" color={colors.success}>{tr.auth.codeResent}</T> : null}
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
