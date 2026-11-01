import { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AngledBox, Button, Checkbox, FutMini, Icon, IconButton, NoticeBox, Screen, StickyBottomBar, T, Loading } from '@/components';
import { colors, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, formatDayTime, formatTime, formatSeat, initials, publicName } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { useAuthState } from '@/lib/auth';
import { useMatch, usePublicProfile, useReserveSeat } from '@/lib/queries';

// reserve_seat refusals that won't change by trying again.
const DEAD_ENDS: string[] = ['match_full', 'join_deadline_passed', 'match_not_joinable', 'match_not_found', 'removed_by_organizer', 'blocked', 'women_only'];

/** Kadroya gir (design/fifa JoinConfirm): your card next to the slot it takes, the summary, then reserve. */
export default function Checkout() {
  const router = useRouter();
  const { id, team } = useLocalSearchParams<{ id: string; team?: string }>();
  const loc = useMyLocation();
  const auth = useAuthState();
  const myId = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.id : undefined;
  const { data: m, isError, refetch } = useMatch(id, loc);
  const { data: me } = usePublicProfile(myId);
  const reserveSeat = useReserveSeat();
  const [legal, setLegal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Set by an error that no retry can fix (full, closed, removed…): the main button then leads on instead.
  const [deadEnd, setDeadEnd] = useState<'explore' | 'match' | null>(null);

  if (!m) return <Loading error={isError} onRetry={refetch} />;

  // Same side rule as the server (assign_team): the asked side, else the emptier one.
  const active = m.participants.filter((p) => p.status !== 'no_show' && !p.bench);
  // A full field means the server puts this seat on the bench (reserve_seat, 0046).
  const toBench = active.length >= m.capacity;
  const benchTaken = m.participants.filter((p) => p.bench && p.status !== 'no_show').length;
  const sideCount = (s: 1 | 2) => active.filter((p, i) => (p.team ?? (i % 2 === 0 ? 1 : 2)) === s).length;
  const side: 1 | 2 = team === '1' ? 1 : team === '2' ? 2 : sideCount(1) <= sideCount(2) ? 1 : 2;
  const perSide = Math.ceil(m.capacity / 2);
  const slotText = toBench ? tr.checkout.slot(benchTaken + 1, m.benchSlots ?? 0) : tr.checkout.slot(Math.min(perSide, sideCount(side) + 1), perSide);
  const slotName = toBench ? tr.checkout.benchShort : tr.checkout.teamShort[side - 1];

  const confirm = () => {
    setError(null);
    reserveSeat.mutate({ matchId: m.id, team: team === '1' ? 1 : team === '2' ? 2 : undefined }, {
      onSuccess: () => router.back(),
      onError: (err: Error) => {
        const key = err.message as keyof typeof tr.checkout.errors;
        setError(tr.checkout.errors[key] ?? tr.checkout.errors.generic);
        if (key === 'already_joined' || key === 'team_full') setDeadEnd('match');
        else if (DEAD_ENDS.includes(key)) setDeadEnd('explore');
        // A pitch admin without a player card: offer to fill in the player fields.
        if (key === 'player_required') Alert.alert(tr.checkout.errors.player_required, undefined, [{ text: tr.common.notNow, style: 'cancel' },
          { text: tr.ownerMode.play.title, onPress: () => router.push({ pathname: '/profile-setup', params: { edit: '1', play: '1' } }) }]);
      },
    });
  };

  const rows: [string, string, string?][] = [
    [tr.checkout.rowTime, `${formatDayTime(m.startsAt)}–${formatTime(m.endsAt)}`],
    [tr.checkout.rowPitch, `${FORMAT_LABEL[m.format]} · ${m.pitch.indoor ? tr.explore.indoor : tr.explore.outdoor}`],
    [tr.checkout.rowCash, formatSeat(m.seatPriceKurus)],
  ];

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={110} style={{ gap: 14 }}>
        <View style={styles.top}>
          <IconButton icon="back" label={tr.common.back} onPress={() => router.back()} />
          <T v="h1Sm">{tr.checkout.title}</T>
        </View>
        <View style={styles.move} accessible accessibilityLabel={tr.checkout.moveA11y(`${toBench ? tr.match.bench : tr.match.teams[side - 1]}, ${slotText}`)}>
          <View style={{ width: 130 }}>
            {me ? (
              <FutMini scale={1.36} overall={me.card?.overall} pos={me.card?.position ? tr.card.positions[me.card.position] : undefined}
                initials={initials(me.firstName, me.lastName)} name={publicName(me.firstName, me.lastName)} age={me.age} avatar={me.avatar} />
            ) : <View style={{ height: 136 }} />}
          </View>
          <Icon name="chevron" size={28} color={colors.gold} />
          <AngledBox cut="card" fill={colors.slotBg} stroke={colors.accentFill} strokeWidth={2} dashed style={styles.slot}>
            <Icon name="plus" size={20} color={colors.accent} />
            <T v="condensed" color={colors.accent} style={{ fontSize: 15 }}>{slotName}</T>
            <T v="condensed" color={colors.accent} style={{ fontSize: 12 }}>{slotText}</T>
          </AngledBox>
        </View>
        <AngledBox cut="panel" fill={colors.panel} stroke={colors.line} style={styles.summary}>
          <T v="condensed" style={{ fontSize: 20, lineHeight: 22 }}>{m.pitch.name.replace(' Halı Saha', '')} · {formatDayTime(m.startsAt)}</T>
          {rows.map(([k, v, c]) => (
            <View key={k} style={styles.row}>
              <T v="small" style={{ fontSize: 14 }}>{k}</T>
              <T v="bodyBold" color={c ?? colors.text} style={{ fontSize: 14 }}>{v}</T>
            </View>
          ))}
        </AngledBox>
        <NoticeBox icon="info">{tr.checkout.policy}</NoticeBox>
        <Checkbox checked={legal} onChange={setLegal} accessibilityLabel={`${tr.checkout.legalA} ${tr.checkout.legalC}`}>
          <T v="body" style={{ fontSize: 14, lineHeight: 20 }}>
            <T v="bodyBold" style={{ fontSize: 14, textDecorationLine: 'underline' }} accessibilityRole="link" onPress={() => router.push('/legal/distance')}>{tr.checkout.legalA}</T>{tr.checkout.legalB}
            <T v="bodyBold" style={{ fontSize: 14, textDecorationLine: 'underline' }} accessibilityRole="link" onPress={() => router.push('/legal/distance')}>{tr.checkout.legalC}</T>{tr.checkout.legalD}
          </T>
        </Checkbox>
      </Screen>
      <StickyBottomBar background={colors.bg}>
        {/* Next to the button, so it can't sit scrolled away under the bar. */}
        {error ? <T v="smallBold" color={colors.danger} accessibilityLiveRegion="polite">{error}</T> : null}
        {deadEnd === 'explore' ? <Button label={tr.match.findOther} onPress={() => router.dismissTo('/explore')} />
          : deadEnd === 'match' ? <Button label={tr.checkout.backToMatch} onPress={() => router.back()} />
          : <Button label={tr.checkout.confirmFree} disabled={!legal} loading={reserveSeat.isPending} onPress={confirm} />}
      </StickyBottomBar>
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  move: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 18, marginTop: space.md },
  slot: { width: 96, height: 130, alignItems: 'center', justifyContent: 'center', gap: 2, paddingBottom: 10 },
  summary: { padding: space.lg, paddingRight: 24, gap: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.lineSoft, paddingTop: 8 },
}));
