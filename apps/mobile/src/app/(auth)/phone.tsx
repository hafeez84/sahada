import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AngledBox, Button, Checkbox, Header, Icon, Input, Screen, Spacer, Stack, StickyBottomBar, T } from '@/components';
import { colors, fonts, sizes, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { sendOtp } from '@/lib/auth';
import { toE164 } from '@/lib/supabase';

export default function PhoneEntry() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  // Pre-ticked (product decision); the optional marketing consent below never is (İYS/KVKK).
  const [kvkk, setKvkk] = useState(true);
  const [marketing, setMarketing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // "0532…" and "+90 532…" (pasted, autofilled) are the same number as "532…".
  const digits = phone.replace(/\D/g, '').replace(/^(90|0)(?=5\d{9}$)/, '');
  const phoneOk = /^5\d{9}$/.test(digits);
  const valid = phoneOk && kvkk;
  // Say why "Kod gönder" is off once the number looks complete.
  const hint = digits.length >= 10 && !phoneOk ? tr.auth.phoneInvalid : phoneOk && !kvkk ? tr.auth.kvkkRequired : null;

  const sendCode = async () => {
    setBusy(true);
    setError(null);
    const sendError = await sendOtp(toE164(digits));
    setBusy(false);
    if (sendError) { setError(sendError); return; }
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
            <Input
              accessibilityLabel={tr.auth.phoneLabel}
              value={phone}
              onChangeText={(v) => { setPhone(v); setError(null); }}
              keyboardType="phone-pad"
              textContentType="telephoneNumber"
              autoComplete="tel"
              maxLength={17}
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
        {error ?? hint ? <T v="smallBold" color={colors.danger}>{error ?? hint}</T> : null}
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
