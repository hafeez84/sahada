import { Share, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, Icon, InfoRow, Loading, ProgressBar, Screen, Spacer, StatusChip, T } from '@/components';
import { colors } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayTime, formatTRY, lowerTR } from '@/lib/format';
import { confirmedCount } from '@/lib/mock';
import { useMyLocation } from '@/lib/location';
import { useMatch } from '@/lib/queries';

export default function PaymentSuccess() {
  const router = useRouter();
  const { matchId } = useLocalSearchParams<{ matchId?: string }>();
  const { data: m, isError, refetch } = useMatch(matchId, useMyLocation());
  if (!m) return <Loading error={isError} onRetry={refetch} />;
  const count = confirmedCount(m);
  const where = `${m.pitch.name.replace(' Halı Saha', '')}, ${lowerTR(formatDayTime(m.startsAt))}`;
  return (
    <Screen backdrop="night" style={{ paddingTop: 100 }}>
      <View style={{ width: 84, height: 84, borderRadius: 42, backgroundColor: colors.success, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="check" size={44} color={colors.onAccent} strokeWidth={3} />
      </View>
      <T v="hero">{tr.payment.successTitle}</T>
      <T v="muted" style={{ fontSize: 16 }}>
        {tr.payment.successBodyA(count)}
        <T v="bodyBold" style={{ fontSize: 16 }}>{tr.payment.successBodyStrong}</T>
        {tr.payment.successBodyB(where)}
      </T>
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <StatusChip label={tr.myMatches.confirmed} />
          <T v="bodyBold" style={{ fontSize: 14 }}>{count}/{m.capacity}</T>
        </View>
        <ProgressBar value={count / m.capacity} color={colors.success} />
        <InfoRow icon="card" right={<T v="bodyBold" color={colors.accent} style={{ fontSize: 14 }} accessibilityRole="link" onPress={() => router.push('/settings/payments')}>{tr.common.receipt}</T>}>
          <T v="body">{tr.payment.paidFee(formatTRY(m.serviceFeeKurus))}</T>
        </InfoRow>
        <InfoRow icon="banknote"><T v="body">{tr.payment.cashDue(formatTRY(m.seatPriceKurus))}</T></InfoRow>
        <InfoRow icon="calendar"><T v="body">{tr.payment.reminder}</T></InfoRow>
      </Card>
      <Spacer />
      <View style={{ gap: 10 }}>
        <Button icon="share" label={tr.payment.shareFriends} onPress={() => Share.share({ message: `https://sahada.app/m/${m.shareCode}` })} />
        <Button variant="secondary" label={tr.payment.goMyMatches} onPress={() => router.replace('/matches')} />
      </View>
    </Screen>
  );
}
