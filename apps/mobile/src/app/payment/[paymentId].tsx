import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, Header, Icon, InfoRow, Loading, Screen, T } from '@/components';
import { colors, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayTime, formatTRY } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { useMatch } from '@/lib/queries';

/**
 * Phase 4: this screen renders a WebView with the iyzico hosted payment page (card form + 3D Secure).
 * Intercept redirects to sahada://payment/success|failed and navigate accordingly.
 * The demo buttons below stand in for that until payments are wired.
 */
export default function Payment() {
  const router = useRouter();
  const { matchId } = useLocalSearchParams<{ paymentId: string; matchId?: string }>();
  const { data: m, isError, refetch } = useMatch(matchId, useMyLocation());
  if (!m) return <Loading error={isError} onRetry={refetch} />;
  const fee = formatTRY(m.serviceFeeKurus);

  return (
    <Screen style={{ gap: 14 }}>
      <Header
        onBack={() => router.back()}
        backIcon="x"
        backLabel={tr.payment.cancel}
        title={tr.payment.cardTitle}
        right={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, paddingRight: space.sm }}><Icon name="lock" size={14} color={colors.success} /><T v="smallBold" color={colors.success}>{tr.payment.secure}</T></View>}
      />
      <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ gap: 2, flex: 1 }}>
          <T v="small">{tr.payment.amount}</T>
          <T v="body" style={{ fontSize: 14 }}>{tr.payment.amountFor(`${m.pitch.name.replace(' Halı Saha', '')}, ${formatDayTime(m.startsAt)}`)}</T>
        </View>
        <T v="priceLg" style={{ fontSize: 34, lineHeight: 36 }}>{fee}</T>
      </Card>
      <View style={{ height: 330, borderRadius: radii.card, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.borderStrong, backgroundColor: colors.sheet, alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.xl }}>
        <Icon name="card" size={28} color={colors.textMuted} />
        <T v="bodyBold" style={{ fontSize: 16 }}>{tr.payment.bankFrame}</T>
        <T v="small" style={{ textAlign: 'center' }}>{tr.payment.bankFrameSub}</T>
      </View>
      <InfoRow icon="shield"><T v="small">{tr.payment.webviewNote}</T></InfoRow>
      <Button label={tr.payment.simulateSuccess} onPress={() => router.replace({ pathname: '/payment/success', params: { matchId: m.id } })} />
      <Button variant="secondary" label={tr.payment.simulateFail} onPress={() => router.replace({ pathname: '/payment/failed', params: { matchId: m.id } })} />
    </Screen>
  );
}
