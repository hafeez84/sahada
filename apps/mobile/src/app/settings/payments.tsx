import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Card, Header, InfoRow, Screen, StatusChip, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatTRY } from '@/lib/format';
import { paymentRows } from '@/lib/mock';

export default function PaymentHistory() {
  const router = useRouter();
  const paid = paymentRows.filter((p) => p.status === 'paid').reduce((s, p) => s + p.amountKurus, 0);
  const refunded = paymentRows.filter((p) => p.status === 'refunded').reduce((s, p) => s + p.amountKurus, 0);
  return (
    <Screen style={{ gap: 12 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} />
      <T v="h1">{tr.history.title}</T>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Card style={{ flex: 1, gap: 2, padding: 14 }}><T v="small">{tr.history.thisMonth}</T><T v="priceLg">{formatTRY(paid)}</T></Card>
        <Card style={{ flex: 1, gap: 2, padding: 14 }}><T v="small">{tr.history.refunded}</T><T v="priceLg" color={colors.success}>{formatTRY(refunded)}</T></Card>
      </View>
      <View>
        {paymentRows.map((p) => (
          <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderBottomWidth: 1, borderBottomColor: colors.divider }}>
            <View style={{ flex: 1, gap: 3 }}>
              <T v="bodyBold">{p.title}</T>
              <T v="small">{p.sub}</T>
              <T v="smallBold" color={colors.accent} accessibilityRole="link">{tr.common.receipt}</T>
            </View>
            <View style={{ alignItems: 'flex-end', gap: 6 }}>
              <T v="price" style={{ fontSize: 22 }}>{formatTRY(p.amountKurus)}</T>
              {p.status === 'paid' ? <StatusChip label={tr.history.paid} /> : <StatusChip tone="muted" icon="refund" label={tr.history.refundedChip} />}
            </View>
          </View>
        ))}
      </View>
      <InfoRow icon="info"><T v="small">{tr.history.note}</T></InfoRow>
    </Screen>
  );
}
