import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Card, Header, Screen, Switch, T, Loading } from '@/components';
import { colors, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useMyProfile, useSetMarketingConsent } from '@/lib/queries';

export default function Consent() {
  const router = useRouter();
  const { data: profile, isError, refetch } = useMyProfile();
  const setConsent = useSetMarketingConsent();
  if (!profile) return <Loading error={isError} onRetry={refetch} />;
  const on = setConsent.isPending ? !!setConsent.variables : profile.marketingConsent;
  return (
    <Screen style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.settings.consent} />
      <T v="muted" style={{ fontSize: 14, lineHeight: 20 }}>{tr.consent.intro}</T>
      <View style={{ paddingHorizontal: 14, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
        <Switch label={tr.consent.marketing} value={on} onValueChange={(v) => setConsent.mutate(v)} />
      </View>
      {setConsent.isError ? <T v="smallBold" color={colors.danger}>{tr.consent.failed}</T> : null}
      <T v="small">{tr.consent.serviceNote}</T>
      <Card onPress={() => router.push('/legal/consent')} accessibilityLabel={tr.consent.readText} style={{ paddingVertical: space.md }}>
        <T v="bodyBold" color={colors.accent}>{tr.consent.readText}</T>
      </Card>
      <Card onPress={() => router.push('/legal/kvkk')} accessibilityLabel={tr.settings.kvkk} style={{ paddingVertical: space.md }}>
        <T v="bodyBold" color={colors.accent}>{tr.settings.kvkk}</T>
      </Card>
    </Screen>
  );
}
