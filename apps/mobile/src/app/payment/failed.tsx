import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, Header, Icon, InfoRow, Screen, StickyBottomBar, T } from '@/components';
import { colors } from '@/theme/tokens';
import { tr } from '@/i18n/tr';

export default function PaymentFailed() {
  const router = useRouter();
  const { matchId } = useLocalSearchParams<{ matchId?: string }>();
  const retry = () => router.replace({ pathname: '/payment/[paymentId]', params: { paymentId: 'pay-demo', matchId: matchId ?? '' } });
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={170}>
        <Header onBack={() => router.back()} backIcon="x" backLabel={tr.common.close} />
        <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: colors.surface2, borderWidth: 2, borderColor: colors.borderStrong, alignItems: 'center', justifyContent: 'center', marginTop: 16 }}>
          <Icon name="x" size={40} strokeWidth={2.5} />
        </View>
        <T v="hero" style={{ fontSize: 44, lineHeight: 46 }}>{tr.payment.failTitle}</T>
        <T v="muted" style={{ fontSize: 16 }}>{tr.payment.failBody}</T>
        <Card style={{ gap: 10 }}>
          <T v="bodyBold">{tr.payment.reasons}</T>
          {tr.payment.reasonList.map((r) => (
            <View key={r} style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.textMuted, marginTop: 7 }} />
              <T v="small" style={{ fontSize: 14, flex: 1 }}>{r}</T>
            </View>
          ))}
        </Card>
        <InfoRow icon="clock" color={colors.text}><T v="bodySemi" style={{ fontSize: 14 }}>{tr.payment.held}</T></InfoRow>
      </Screen>
      <StickyBottomBar>
        <Button label={tr.payment.retry} onPress={retry} />
        <Button variant="secondary" label={tr.payment.otherCard} onPress={retry} />
      </StickyBottomBar>
    </View>
  );
}
