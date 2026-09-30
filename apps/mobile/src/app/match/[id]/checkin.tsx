import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, Header, ProgressBar, Screen, StatusChip, T } from '@/components';
import { colors, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayTime, formatTRY } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { useCheckin, useMatch } from '@/lib/queries';
import { useAuthState } from '@/lib/auth';

export default function CheckIn() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loc = useMyLocation();
  const auth = useAuthState();
  const { data: m } = useMatch(id, loc);
  const checkin = useCheckin();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!m) return null;

  const myId = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.id : undefined;
  const me = m.participants.find((p) => p.person.id === myId);
  const iAmCheckedIn = me?.status === 'checked_in';
  const arrived = m.participants.filter((p) => p.status === 'checked_in').length;

  const submit = (args: { code?: string; lat?: number; lng?: number }) => {
    setError(null);
    checkin.mutate(
      { matchId: m.id, ...args },
      { onError: (err: Error) => setError(tr.checkin.errors[err.message as keyof typeof tr.checkin.errors] ?? tr.checkin.errors.generic) },
    );
  };

  const checkInWithGps = async () => {
    setBusy(true);
    setError(null);
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== Location.PermissionStatus.GRANTED) {
      setBusy(false);
      setError(tr.checkin.errors.generic);
      return;
    }
    const pos = await Location.getCurrentPositionAsync();
    setBusy(false);
    submit({ lat: pos.coords.latitude, lng: pos.coords.longitude });
  };

  // Camera barcode scanning needs expo-camera (not yet a dependency) + a native rebuild — the
  // GPS path above covers the same check_in RPC, so this screen isn't blocked on it.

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
        {iAmCheckedIn ? (
          <View style={styles.viewfinder} accessibilityLabel={tr.checkin.checkedIn}>
            <T v="small">{tr.checkin.checkedIn}</T>
          </View>
        ) : (
          <View style={styles.viewfinder} accessibilityLabel={tr.checkin.camera}>
            <View style={[styles.corner, { left: 14, top: 14, borderLeftWidth: 4, borderTopWidth: 4, borderTopLeftRadius: 8 }]} />
            <View style={[styles.corner, { right: 14, top: 14, borderRightWidth: 4, borderTopWidth: 4, borderTopRightRadius: 8 }]} />
            <View style={[styles.corner, { left: 14, bottom: 14, borderLeftWidth: 4, borderBottomWidth: 4, borderBottomLeftRadius: 8 }]} />
            <View style={[styles.corner, { right: 14, bottom: 14, borderRightWidth: 4, borderBottomWidth: 4, borderBottomRightRadius: 8 }]} />
            <T v="small">{busy ? tr.checkin.locating : tr.checkin.camera}</T>
          </View>
        )}
        <T v="small" style={{ textAlign: 'center' }}>{tr.checkin.scanHint}</T>
        {error ? <T v="smallBold" color={colors.accent}>{error}</T> : null}
        {!iAmCheckedIn ? (
          <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
            <Button small disabled label={tr.checkin.scan} icon="qr" style={{ flex: 1, paddingHorizontal: space.sm }} />
            <Button small variant="secondary" loading={busy} label={tr.checkin.gps} icon="pin" onPress={checkInWithGps} style={{ flex: 1, paddingHorizontal: space.sm }} />
          </View>
        ) : null}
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
