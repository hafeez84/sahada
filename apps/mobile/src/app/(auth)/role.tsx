import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AngledBox, Card, Header, Icon, Screen, StepIndicator, T, type IconName } from '@/components';
import { colors, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { upperTR } from '@/lib/format';

function RoleCard({ icon, title, body, gold, onPress }: { icon: IconName; title: string; body: string; gold?: boolean; onPress: () => void }) {
  return (
    <Card onPress={onPress} accessibilityLabel={`${title}. ${body}`} highlight={gold}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.lg }}>
      <AngledBox cut="icon" fill={colors.surface2} style={{ width: 56, height: 52, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={26} color={gold ? colors.gold : colors.accent} />
      </AngledBox>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="condensed" style={{ fontSize: 24, lineHeight: 30 }}>{upperTR(title)}</T>
        <T v="muted" style={{ fontSize: 14, lineHeight: 20 }}>{body}</T>
      </View>
      <Icon name="chevron" size={20} color={gold ? colors.gold : colors.textMuted} />
    </Card>
  );
}

/** Sign-up step 3 (10m): player (profile and card) or pitch admin (claim, then owner mode; no card). */
export default function RoleStep() {
  const router = useRouter();
  const { city, marketing } = useLocalSearchParams<{ city: string; marketing?: string }>();
  const params = { city, marketing: marketing ?? '0' };
  return (
    <Screen pad={sizes.authPad} style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} right={<StepIndicator step={3} total={4} />} />
      <T v="h1">{tr.auth.roleTitle}</T>
      <T v="muted">
        {city} · <T v="bodyBold" color={colors.accent} onPress={() => router.back()} accessibilityRole="button">{tr.auth.cityChange}</T>
      </T>
      <RoleCard icon="shirt" title={tr.auth.rolePlayer} body={tr.auth.rolePlayerBody} onPress={() => router.push({ pathname: '/profile-setup', params })} />
      <RoleCard icon="map" gold title={tr.auth.roleOwner} body={tr.auth.roleOwnerBody}
        onPress={() => router.push({ pathname: '/settings/claim', params: { ...params, onboarding: '1' } })} />
      <T v="small" style={{ textAlign: 'center', marginTop: space.md }}>{tr.auth.roleNote}</T>
    </Screen>
  );
}
