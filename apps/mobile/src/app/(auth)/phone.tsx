import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AngledBox, Button, Checkbox, Header, Icon, Screen, Spacer, Stack, StickyBottomBar, T } from '@/components';
import { colors, fonts, sizes, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { supabase, toE164 } from '@/lib/supabase';

export default function PhoneEntry() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  // Pre-ticked (product decision); the optional marketing consent below never is (İYS/KVKK).
  const [kvkk, setKvkk] = useState(true);
  const [marketing, setMarketing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const digits = phone.replace(/\D/g, '');
  const valid = /^5\d{9}$/.test(digits) && kvkk;

  const sendCode = async () => {
    setBusy(true);
    setError(null);
    const e164 = toE164(digits);
    // Server decides whether this number is allowed another SMS (SPEC §3, §9.3).
    const gate = await supabase.rpc('otp_can_send', { p_phone: e164 });
    if (gate.error) {
      setBusy(false);
      setError(gate.error.message.includes('otp_locked_out') ? tr.auth.otpLockedOut : gate.error.message.includes('otp_daily_cap') ? tr.auth.otpDailyCap : tr.auth.otpSendFailed);
      return;
    }
    const { error: sendError } = await supabase.auth.signInWithOtp({ phone: e164 });
    setBusy(false);
    if (sendError) {
      setError(tr.auth.otpSendFailed);
      return;
    }
    router.push({ pathname: '/otp', params: { phone: digits, marketing: marketing ? '1' : '0' } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen pad={sizes.authPad} bottomSpace={110}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} />
        <T v="h1">{tr.auth.phoneTitle}</T>
        <T v="muted">{tr.auth.phoneIntro}</T>
        <Stack gap={6}>
          <T v="small" style={{ fontFamily: fonts.bodySemi }}>{tr.auth.phoneLabel}</T>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Pressable accessibilityRole="button" accessibilityLabel={tr.auth.countryCodeA11y}>
              <AngledBox cut="button" fill={colors.panel} stroke={colors.line} style={styles.cc}>
                <T v="condensed" style={{ fontSize: 18 }}>{tr.auth.countryCode}</T>
                <Icon name="chevron" size={14} color={colors.textMuted} />
              </AngledBox>
            </Pressable>
            <AngledBox cut="button" fill={colors.panel} stroke={colors.accent} strokeWidth={2} style={{ flex: 1 }}>
            <TextInput
              accessibilityLabel={tr.auth.phoneLabel}
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              autoComplete="tel"
              maxLength={13}
              placeholder={tr.auth.phonePlaceholder}
              placeholderTextColor={colors.textMuted}
              selectionColor={colors.accent}
              style={styles.phone}
            />
            </AngledBox>
          </View>
        </Stack>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Icon name="shield" size={16} color={colors.success} />
          <T v="small" color={colors.success} style={{ flex: 1 }}>{tr.auth.oneAccount}</T>
        </View>
        {error ? <T v="smallBold" color={colors.accent}>{error}</T> : null}
        <Spacer />
        <Checkbox checked={kvkk} onChange={setKvkk} accessibilityLabel={`${tr.auth.kvkkA} ${tr.auth.termsA}`}>
          <T v="body" style={{ fontSize: 14, lineHeight: 20 }}>
            <T v="bodyBold" style={styles.link} accessibilityRole="link" onPress={() => router.push('/legal/kvkk')}>{tr.auth.kvkkA}</T>{tr.auth.kvkkB}
            <T v="bodyBold" style={styles.link} accessibilityRole="link" onPress={() => router.push('/legal/terms')}>{tr.auth.termsA}</T>{tr.auth.termsB}
          </T>
        </Checkbox>
        <Checkbox checked={marketing} onChange={setMarketing} accessibilityLabel={tr.auth.marketing}>
          <T v="muted" style={{ fontSize: 14, lineHeight: 20 }}>{tr.auth.marketing}</T>
        </Checkbox>
      </Screen>
      <StickyBottomBar>
        <Button label={tr.auth.sendCode} disabled={!valid} loading={busy} onPress={sendCode} />
      </StickyBottomBar>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  cc: { height: 58, paddingHorizontal: space.lg, flexDirection: 'row', alignItems: 'center', gap: 6 },
  phone: { height: 58, paddingHorizontal: space.xl, color: colors.text, fontFamily: fonts.display, fontSize: 24, letterSpacing: 1 },
  link: { fontSize: 14, textDecorationLine: 'underline' },
}));
