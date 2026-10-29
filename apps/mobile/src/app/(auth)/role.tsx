import { useLocalSearchParams, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { ChoiceCard, Header, Screen, StepIndicator, T } from '@/components';
import { colors, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';

/** Sign-up step 3 (10m): player (profile and card) or pitch admin (claim, then owner mode; no card). */
export default function RoleStep() {
  const router = useRouter();
  const { city, marketing } = useLocalSearchParams<{ city: string; marketing?: string }>();
  const params = { city, marketing: marketing ?? '0' };
  return (
    <Screen pad={sizes.authPad} style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} right={<StepIndicator step={3} total={4} />} />
      <T v="h1">{tr.auth.roleTitle}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <T v="muted">{city} · </T>
        <Pressable accessibilityRole="button" accessibilityLabel={tr.auth.cityChange} hitSlop={12} onPress={() => router.back()}>
          <T v="bodyBold" color={colors.accent}>{tr.auth.cityChange}</T>
        </Pressable>
      </View>
      <ChoiceCard icon="shirt" title={tr.auth.rolePlayer} body={tr.auth.rolePlayerBody} onPress={() => router.push({ pathname: '/profile-setup', params })} />
      <ChoiceCard icon="map" gold title={tr.auth.roleOwner} body={tr.auth.roleOwnerBody}
        onPress={() => router.push({ pathname: '/settings/claim', params: { ...params, onboarding: '1' } })} />
      <T v="small" style={{ textAlign: 'center', marginTop: space.md }}>{tr.auth.roleNote}</T>
    </Screen>
  );
}
