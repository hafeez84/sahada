import { useEffect, useRef, useState } from 'react';
import { Linking, View } from 'react-native';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AngledBox, Button, Card, CheckBurst, Header, Screen, T, Loading, useBecameTrue } from '@/components';
import { colors, space } from '@/theme/tokens';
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
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  // One silent try per visit when the window is open and location is already allowed (no prompt).
  const tried = useRef(false);
  const myId = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.id : undefined;
  // Animate the tick only for a check-in that lands while this screen is open.
  const [justIn] = useBecameTrue(m ? m.participants.find((p) => p.person.id === myId)?.status === 'checked_in' : undefined);

  const me = m?.participants.find((p) => p.person.id === myId);
  const iAmCheckedIn = me?.status === 'checked_in';
  // Same window as check_in_at (0056): 30 min before to 30 min after kick-off, confirmed matches only.
  const windowOpen = !!m && m.status === 'confirmed' && now >= m.startsAt.getTime() - 30 * 60e3 && now <= m.startsAt.getTime() + 30 * 60e3;

  const checkInHere = async (ask: boolean) => {
    if (!m) return;
    setError(null);
    const perm = ask ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync();
    if (perm.status !== Location.PermissionStatus.GRANTED) {
      if (ask) setError(tr.checkin.errors.location_denied);
      return;
    }
    setBusy(true);
    const pos = await currentPosition();
    setBusy(false);
    if (!pos) { if (ask) setError(tr.checkin.errors.no_location); return; }
    checkin.mutate(
      { matchId: m.id, lat: pos.lat, lng: pos.lng },
      // The silent try stays quiet when too far; the button says why.
      { onError: (err: Error) => ask && setError(tr.checkin.errors[err.message as keyof typeof tr.checkin.errors] ?? tr.checkin.errors.generic) },
    );
  };

  useEffect(() => {
    if (!windowOpen || iAmCheckedIn || !me || tried.current) return;
    tried.current = true;
    checkInHere(false);
  }, [windowOpen, iAmCheckedIn, me]); // eslint-disable-line react-hooks/exhaustive-deps -- once per visit

  if (!m) return <Loading error={isError} onRetry={refetch} />;
  const arrived = m.participants.filter((p) => p.status === 'checked_in').length;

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
        <T v="small" style={{ fontSize: 13, marginTop: 4 }}>{m.seatPriceKurus ? tr.checkin.cashLine(m.pitch.indoor ? tr.explore.indoor : tr.explore.outdoor, formatTRY(m.seatPriceKurus)) : tr.match.freePitch}</T>
      </View>
      <Card style={{ alignItems: 'center', padding: 18, gap: 14 }}>
        <T v="condensed" style={{ fontSize: 20 }}>{tr.checkin.arrived}</T>
        {iAmCheckedIn ? (
          <View style={{ alignItems: 'center' }} accessible accessibilityLabel={tr.checkin.checkedIn}>
            <CheckBurst instant={!justIn} />
            <T v="condensed" color={colors.success} style={{ fontSize: 22 }}>{tr.checkin.checkedIn}</T>
          </View>
        ) : (
          <>
            <T v="small" style={{ textAlign: 'center' }}>{windowOpen ? tr.checkin.howItWorks : m.status === 'open' || m.status === 'booking' ? tr.checkin.errors.not_confirmed : tr.checkin.closedHint}</T>
            <Button label={tr.checkin.here} icon="pin" disabled={!windowOpen} loading={busy || checkin.isPending} onPress={() => checkInHere(true)} style={{ alignSelf: 'stretch' }} />
            {busy ? <T v="small">{tr.checkin.locating}</T> : null}
          </>
        )}
        {error ? <T v="smallBold" color={colors.danger} style={{ textAlign: 'center' }}>{error}</T> : null}
        {/* Denied once, iOS won't ask again: the way out is the system settings. */}
        {error === tr.checkin.errors.location_denied ? (
          <Button small variant="secondary" label={tr.checkin.openSettings} onPress={() => Linking.openSettings()} />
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
