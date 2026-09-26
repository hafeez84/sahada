import { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Header, InfoRow, OtpInput, Screen, StickyBottomBar, T } from '@/components';
import { colors, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';

function mask(digits?: string) {
  const d = digits && digits.length === 10 ? digits : '5320000047';
  return `+90 ${d.slice(0, 3)} ••• •• ${d.slice(8)}`;
}

export default function OtpVerify() {
  const router = useRouter();
  const { phone } = useLocalSearchParams<{ phone?: string }>();
  const [code, setCode] = useState('');
  const [left, setLeft] = useState(42);

  useEffect(() => {
    const t = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);

  // Phase 2: supabase.auth.verifyOtp({ phone, token: code, type: 'sms' })
  const verify = () => router.push('/profile-setup');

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
        <View style={{ marginTop: space.sm }}>
          <InfoRow icon="info"><T v="small">{tr.auth.lockoutNote}</T></InfoRow>
        </View>
      </Screen>
      <StickyBottomBar>
        <Button label={tr.auth.verify} disabled={code.length < 6} onPress={verify} />
      </StickyBottomBar>
    </View>
  );
}
