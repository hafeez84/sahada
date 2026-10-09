import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, Checkbox, Header, Icon, InfoRow, NoticeBox, Screen, StickyBottomBar, T, Loading } from '@/components';
import { colors, radii, sizes, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, formatDayTime, formatTime, formatTRY, formatSeat } from '@/lib/format';
import { confirmedCount } from '@/lib/mock';
import { useMyLocation } from '@/lib/location';
import { useMatch, useReserveSeat } from '@/lib/queries';

export default function Checkout() {
  const router = useRouter();
  const { id, team } = useLocalSearchParams<{ id: string; team?: string }>();
  const loc = useMyLocation();
  const { data: m, isError, refetch } = useMatch(id, loc);
  const reserveSeat = useReserveSeat();
  const [legal, setLegal] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!m) return <Loading error={isError} onRetry={refetch} />;

  const confirm = () => {
    setError(null);
    reserveSeat.mutate({ matchId: m.id, team: team === '1' ? 1 : team === '2' ? 2 : undefined }, {
      onSuccess: () => router.back(),
      onError: (err: Error) => {
        const key = err.message as keyof typeof tr.checkout.errors;
        setError(tr.checkout.errors[key] ?? tr.checkout.errors.generic);
      },
    });
  };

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
        <NoticeBox icon="info">{tr.checkout.freeNotice}</NoticeBox>
        <Card style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: space.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Icon name="card" size={20} />
            <T v="body">{tr.checkout.step2}</T>
          </View>
          <T v="price">{formatSeat(m.seatPriceKurus)}</T>
        </Card>
        <InfoRow icon="info"><T v="small">{tr.checkout.policy}</T></InfoRow>
        <Checkbox checked={legal} onChange={setLegal} accessibilityLabel={`${tr.checkout.legalA} ${tr.checkout.legalC}`}>
          <T v="body" style={{ fontSize: 14, lineHeight: 20 }}>
            <T v="bodyBold" style={{ fontSize: 14, textDecorationLine: 'underline' }} accessibilityRole="link" onPress={() => router.push('/legal/distance')}>{tr.checkout.legalA}</T>{tr.checkout.legalB}
            <T v="bodyBold" style={{ fontSize: 14, textDecorationLine: 'underline' }} accessibilityRole="link" onPress={() => router.push('/legal/distance')}>{tr.checkout.legalC}</T>{tr.checkout.legalD}
          </T>
        </Checkbox>
        {error ? <T v="smallBold" color={colors.accent}>{error}</T> : null}
      </Screen>
      <StickyBottomBar>
        <Button label={tr.checkout.confirmFree} disabled={!legal} loading={reserveSeat.isPending} onPress={confirm} />
      </StickyBottomBar>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  seats: { height: sizes.statusChip, paddingHorizontal: 10, borderRadius: radii.pill, backgroundColor: colors.surface2, justifyContent: 'center' },
}));
