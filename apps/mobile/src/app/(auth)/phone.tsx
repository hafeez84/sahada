import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Checkbox, Header, Icon, Screen, Stack, StickyBottomBar, T } from '@/components';
import { colors, fonts, radii, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';

export default function PhoneEntry() {
  const router = useRouter();
  const [phone, setPhone] = useState('');
  const [kvkk, setKvkk] = useState(false);
  const [marketing, setMarketing] = useState(false);
  const digits = phone.replace(/\D/g, '');
  const valid = /^5\d{9}$/.test(digits) && kvkk;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen pad={sizes.authPad} bottomSpace={110}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} />
        <T v="h1">{tr.auth.phoneTitle}</T>
        <T v="muted">{tr.auth.phoneIntro}</T>
        <Stack gap={6}>
          <T v="small" style={{ fontFamily: fonts.bodySemi }}>{tr.auth.phoneLabel}</T>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Pressable accessibilityRole="button" accessibilityLabel={tr.auth.countryCodeA11y} style={styles.cc}>
              <T v="bodySemi" style={{ fontSize: 16 }}>{tr.auth.countryCode}</T>
              <Icon name="chevron" size={14} color={colors.textMuted} />
            </Pressable>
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
          </View>
        </Stack>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Icon name="shield" size={16} color={colors.success} />
          <T v="small" color={colors.success} style={{ flex: 1 }}>{tr.auth.oneAccount}</T>
        </View>
        <View style={{ height: space.xxl }} />
        <Checkbox checked={kvkk} onChange={setKvkk} accessibilityLabel={`${tr.auth.kvkkA} ${tr.auth.termsA}`}>
          <T v="body" style={{ fontSize: 14, lineHeight: 20 }}>
            <T v="bodyBold" style={styles.link}>{tr.auth.kvkkA}</T>{tr.auth.kvkkB}
            <T v="bodyBold" style={styles.link}>{tr.auth.termsA}</T>{tr.auth.termsB}
          </T>
        </Checkbox>
        <Checkbox checked={marketing} onChange={setMarketing} accessibilityLabel={tr.auth.marketing}>
          <T v="muted" style={{ fontSize: 14, lineHeight: 20 }}>{tr.auth.marketing}</T>
        </Checkbox>
      </Screen>
      <StickyBottomBar>
        <Button label={tr.auth.sendCode} disabled={!valid} onPress={() => router.push({ pathname: '/otp', params: { phone: digits } })} />
      </StickyBottomBar>
    </View>
  );
}

const styles = StyleSheet.create({
  cc: { height: 56, paddingHorizontal: space.md, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 6 },
  phone: { flex: 1, height: 56, paddingHorizontal: space.lg, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 2, borderColor: colors.accent, color: colors.text, fontFamily: fonts.bodySemi, fontSize: 18, letterSpacing: 1 },
  link: { fontSize: 14, textDecorationLine: 'underline' },
});
