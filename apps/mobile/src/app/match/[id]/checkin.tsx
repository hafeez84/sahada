import { StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, Header, ProgressBar, Screen, StatusChip, T } from '@/components';
import { colors, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayTime, formatTRY } from '@/lib/format';
import { findMatch } from '@/lib/mock';

export default function CheckIn() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const m = findMatch(id);
  const arrived = m.participants.filter((p) => p.status === 'checked_in').length;
  // Phase 6: expo-camera barcode scanning → check_in(match_id, code); GPS → check_in(match_id, null, lat, lng)
  return (
    <Screen>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.checkin.title} bigTitle />
      <View style={{ gap: 6 }}>
        <StatusChip label={tr.checkin.confirmed} />
        <T v="titleLg" style={{ fontSize: 20 }}>{m.pitch.name.replace(' Halı Saha', '')} · {formatDayTime(m.startsAt)}</T>
        <T v="small" style={{ fontSize: 14 }}>{tr.checkin.cashLine(formatTRY(m.seatPriceKurus))}</T>
      </View>
      <Card style={{ alignItems: 'center', padding: 18, gap: 14, borderRadius: radii.xl }}>
        <T v="title" style={{ fontSize: 18 }}>{tr.checkin.arrived}</T>
        <View style={styles.viewfinder} accessibilityLabel={tr.checkin.camera}>
          <View style={[styles.corner, { left: 14, top: 14, borderLeftWidth: 4, borderTopWidth: 4, borderTopLeftRadius: 8 }]} />
          <View style={[styles.corner, { right: 14, top: 14, borderRightWidth: 4, borderTopWidth: 4, borderTopRightRadius: 8 }]} />
          <View style={[styles.corner, { left: 14, bottom: 14, borderLeftWidth: 4, borderBottomWidth: 4, borderBottomLeftRadius: 8 }]} />
          <View style={[styles.corner, { right: 14, bottom: 14, borderRightWidth: 4, borderBottomWidth: 4, borderBottomRightRadius: 8 }]} />
          <T v="small">{tr.checkin.camera}</T>
        </View>
        <T v="small" style={{ textAlign: 'center' }}>{tr.checkin.scanHint}</T>
        <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
          <Button small label={tr.checkin.scan} icon="qr" style={{ flex: 1, paddingHorizontal: space.sm }} />
          <Button small variant="secondary" label={tr.checkin.gps} icon="pin" style={{ flex: 1, paddingHorizontal: space.sm }} />
        </View>
      </Card>
      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T v="bodyBold" style={{ fontSize: 14 }}>{tr.checkin.arrivedCount}</T>
          <T v="small" style={{ fontSize: 14 }}>{arrived}/{m.capacity}</T>
        </View>
        <ProgressBar value={arrived / m.capacity} color={colors.success} />
      </View>
      <Button variant="secondary" iconRight="chevron" label={tr.checkin.rate} onPress={() => router.push(`/match/${m.id}/rate`)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  viewfinder: { width: 220, height: 220, borderRadius: radii.card, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  corner: { position: 'absolute', width: 36, height: 36, borderColor: colors.accent },
});
