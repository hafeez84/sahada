import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, Checkbox, Header, Icon, InfoRow, NoticeBox, Screen, StickyBottomBar, T } from '@/components';
import { colors, radii, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, formatDayTime, formatTime, formatTRY } from '@/lib/format';
import { confirmedCount, findMatch } from '@/lib/mock';

function Step({ n, on, title, sub, amount }: { n: string; on?: boolean; title: string; sub: string; amount: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: on ? colors.accent : colors.border, alignItems: 'center', justifyContent: 'center' }}>
        <T v="smallBold" color={on ? colors.onAccent : colors.text} style={{ fontSize: 14 }}>{n}</T>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T v="bodyBold" style={{ fontSize: 16 }}>{title}</T>
        <T v="small">{sub}</T>
      </View>
      <T v="price">{amount}</T>
    </View>
  );
}

export default function Checkout() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const m = findMatch(id);
  const [legal, setLegal] = useState(false);
  const fee = formatTRY(m.serviceFeeKurus);

  // Phase 4: call reserve_seat(match_id) → payments-init → open /payment/[paymentId] with the iyzico page URL.
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={110} style={{ gap: 14 }}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.checkout.title} />
        <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14 }}>
          <View style={{ gap: 2 }}>
            <T v="bodyBold" style={{ fontSize: 16 }}>{m.pitch.name.replace(' Halı Saha', '')} · {FORMAT_LABEL[m.format]}</T>
            <T v="small">{formatDayTime(m.startsAt)}–{formatTime(m.endsAt)} · {m.pitch.indoor ? tr.explore.indoor : tr.explore.outdoor}</T>
          </View>
          {/* Filled seat-count pill (design uses surface2 with no border here, unlike StatusChip). */}
          <View style={styles.seats}><T v="smallBold">{confirmedCount(m)}/{m.capacity}</T></View>
        </Card>
        <T v="title" style={{ fontSize: 18 }}>{tr.checkout.howPaid}</T>
        <Card style={{ gap: 6 }}>
          <Step n="1" on title={tr.checkout.step1} sub={tr.checkout.step1Sub} amount={fee} />
          <View style={{ width: 2, height: 16, marginLeft: 14, backgroundColor: colors.border }} />
          <Step n="2" title={tr.checkout.step2} sub={tr.checkout.step2Sub} amount={formatTRY(m.seatPriceKurus)} />
        </Card>
        <NoticeBox icon="refund">{tr.checkout.refundBox(fee)}</NoticeBox>
        <Card style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}>
          <Icon name="card" size={20} />
          <T v="body" style={{ flex: 1 }}>{tr.checkout.savedCard('2081')}</T>
          <T v="bodyBold" color={colors.accent} style={{ fontSize: 14 }} accessibilityRole="button" onPress={() => router.push('/payment/pay-demo')}>{tr.common.change}</T>
        </Card>
        <NoticeBox icon="lock" tone="dashed">{tr.checkout.fullInAppSoon}</NoticeBox>
        <InfoRow icon="info"><T v="small">{tr.checkout.policy}</T></InfoRow>
        <Checkbox checked={legal} onChange={setLegal} accessibilityLabel={`${tr.checkout.legalA} ${tr.checkout.legalC}`}>
          <T v="body" style={{ fontSize: 14, lineHeight: 20 }}>
            <T v="bodyBold" style={{ fontSize: 14, textDecorationLine: 'underline' }}>{tr.checkout.legalA}</T>{tr.checkout.legalB}
            <T v="bodyBold" style={{ fontSize: 14, textDecorationLine: 'underline' }}>{tr.checkout.legalC}</T>{tr.checkout.legalD}
          </T>
        </Checkbox>
      </Screen>
      <StickyBottomBar>
        <Button label={tr.checkout.pay(fee)} disabled={!legal} onPress={() => router.push({ pathname: '/payment/[paymentId]', params: { paymentId: 'pay-demo', matchId: m.id } })} />
      </StickyBottomBar>
    </View>
  );
}

const styles = StyleSheet.create({
  seats: { height: sizes.statusChip, paddingHorizontal: 10, borderRadius: radii.pill, backgroundColor: colors.surface2, justifyContent: 'center' },
});
