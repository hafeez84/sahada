import { useEffect, useRef, useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AngledBox, Button, Card, CheckBurst, Header, Screen, T, Loading, useBecameTrue } from '@/components';
import { colors, fonts, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatCountdown, formatDayTime, formatTRY } from '@/lib/format';
import { currentPosition, useMyLocation } from '@/lib/location';
import { useCheckin, useMatch } from '@/lib/queries';
import { useAuthState } from '@/lib/auth';

export default function CheckIn() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loc = useMyLocation();
  const auth = useAuthState();
  const { data: m, isError, refetch } = useMatch(id, loc);
  const checkin = useCheckin();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [manual, setManual] = useState(false);
  const [typed, setTyped] = useState('');
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const [camPerm, requestCamPerm] = useCameraPermissions();
  // onBarcodeScanned fires per frame; only the first read of a scan session counts.
  const scanned = useRef(false);
  const myId = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.id : undefined;
  // Animate the tick only for a check-in that lands while this screen is open.
  const [justIn] = useBecameTrue(m ? m.participants.find((p) => p.person.id === myId)?.status === 'checked_in' : undefined);

  if (!m) return <Loading error={isError} onRetry={refetch} />;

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
    const pos = await currentPosition();
    setBusy(false);
    if (!pos) { setError(tr.checkin.errors.no_location); return; }
    submit({ lat: pos.lat, lng: pos.lng });
  };

  const startScan = async () => {
    setError(null);
    const perm = camPerm?.granted ? camPerm : await requestCamPerm();
    if (!perm.granted) { setError(tr.checkin.errors.camera_denied); return; }
    scanned.current = false;
    setScanning(true);
  };

  const onScan = ({ data }: { data: string }) => {
    if (scanned.current) return;
    scanned.current = true;
    setScanning(false);
    submit({ code: data.trim().toLowerCase() });
  };

  return (
    <Screen backdrop="night">
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.checkin.title} bigTitle />
      {/* Countdown to kick-off, big and gold, as on a stadium board. */}
      <View style={{ alignItems: 'center', gap: 2 }}>
        <T v="kicker" style={{ letterSpacing: 3 }} numberOfLines={1}>
          {[m.pitch.name.replace(' Halı Saha', ''), m.format.toUpperCase(), me?.team ? tr.match.teams[me.team - 1] : null].filter(Boolean).join(' · ')}
        </T>
        {/* Count down on match day; further out the board just shows when it starts. */}
        {m.startsAt.getTime() > now ? (
          <>
            <T v="hero" color={colors.gold} style={{ fontSize: 72, lineHeight: 74 }} numberOfLines={1} adjustsFontSizeToFit>
              {m.startsAt.getTime() - now < 864e5 ? formatCountdown(m.startsAt.getTime() - now) : formatDayTime(m.startsAt)}
            </T>
            <T v="kicker" color={colors.text} style={{ fontSize: 14 }}>{tr.checkin.toKickoff}</T>
          </>
        ) : null}
        <T v="small" style={{ fontSize: 13, marginTop: 4 }}>{m.seatPriceKurus ? tr.checkin.cashLine(formatTRY(m.seatPriceKurus)) : tr.match.freePitch}</T>
      </View>
      <Card style={{ alignItems: 'center', padding: 18, gap: 14 }}>
        <T v="condensed" style={{ fontSize: 20 }}>{tr.checkin.arrived}</T>
        {iAmCheckedIn ? (
          <View style={{ alignItems: 'center' }} accessible accessibilityLabel={tr.checkin.checkedIn}>
            <CheckBurst instant={!justIn} />
            <T v="condensed" color={colors.success} style={{ fontSize: 22 }}>{tr.checkin.checkedIn}</T>
          </View>
        ) : (
          <View style={styles.viewfinder} accessibilityLabel={tr.checkin.camera}>
            {scanning ? (
              <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={onScan} />
            ) : (
              <T v="small">{busy ? tr.checkin.locating : checkin.isPending ? tr.checkin.checking : tr.checkin.camera}</T>
            )}
            <View style={[styles.corner, { left: 14, top: 14, borderLeftWidth: 4, borderTopWidth: 4 }]} />
            <View style={[styles.corner, { right: 14, top: 14, borderRightWidth: 4, borderTopWidth: 4 }]} />
            <View style={[styles.corner, { left: 14, bottom: 14, borderLeftWidth: 4, borderBottomWidth: 4 }]} />
            <View style={[styles.corner, { right: 14, bottom: 14, borderRightWidth: 4, borderBottomWidth: 4 }]} />
          </View>
        )}
        <T v="small" style={{ textAlign: 'center' }}>{tr.checkin.scanHint}</T>
        {error ? <T v="smallBold" color={colors.danger}>{error}</T> : null}
        {!iAmCheckedIn ? (
          <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
            <Button small label={scanning ? tr.common.cancel : tr.checkin.scan} icon="qr" onPress={scanning ? () => setScanning(false) : startScan} style={{ flex: 1, paddingHorizontal: space.sm }} />
            <Button small variant="secondary" loading={busy} label={tr.checkin.gps} icon="pin" onPress={checkInWithGps} style={{ flex: 1, paddingHorizontal: space.sm }} />
          </View>
        ) : null}
        {!iAmCheckedIn && !manual ? (
          <T v="bodySemi" color={colors.accent} accessibilityRole="button" onPress={() => setManual(true)}>{tr.checkin.manual}</T>
        ) : null}
        {!iAmCheckedIn && manual ? (
          <View style={{ flexDirection: 'row', gap: 10, alignSelf: 'stretch' }}>
            <TextInput
              accessibilityLabel={tr.checkin.manualLabel}
              placeholder={tr.checkin.manualPlaceholder}
              placeholderTextColor={colors.textMuted}
              value={typed}
              onChangeText={(t) => setTyped(t.replace(/\s/g, '').toLowerCase())}
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={8}
              autoFocus
              returnKeyType="go"
              onSubmitEditing={() => typed.length === 8 && submit({ code: typed })}
              style={styles.codeInput}
            />
            <Button small label={tr.checkin.manualSubmit} disabled={typed.length !== 8} loading={checkin.isPending} onPress={() => submit({ code: typed })} />
          </View>
        ) : null}
      </Card>
      <View style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T v="kicker" color={colors.text}>{tr.checkin.arrivedCount}</T>
          <T v="kicker" color={colors.success}>{tr.checkin.arrivedOf(arrived, m.capacity)}</T>
        </View>
        <View style={{ flexDirection: 'row', gap: 4 }} accessible accessibilityLabel={tr.checkin.arrivedOf(arrived, m.capacity)}>
          {Array.from({ length: m.capacity }, (_, i) => <AngledBox key={i} cut="icon" fill={i < arrived ? colors.success : colors.track} style={{ flex: 1, height: 10 }} />)}
        </View>
      </View>
      <Button variant="secondary" iconRight="chevron" label={tr.checkin.rate} onPress={() => router.push(`/match/${m.id}/rate`)} />
    </Screen>
  );
}

const styles = themed(() => StyleSheet.create({
  viewfinder: { width: 220, height: 200, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  corner: { position: 'absolute', width: 36, height: 36, borderColor: colors.accent },
  codeInput: { flex: 1, height: 44, paddingHorizontal: 12, backgroundColor: colors.bg, borderWidth: 1, borderColor: colors.border, color: colors.text, fontFamily: fonts.bodyBold, fontSize: 18, letterSpacing: 2 },
}));
