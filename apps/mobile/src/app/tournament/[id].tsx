import { useState } from 'react';
import { Alert, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AngledBox, Button, Card, Chip, ChipRow, CupTile, Header, Icon, InfoRow, Loading, Screen, Stack, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayTime, formatLongDateTime } from '@/lib/format';
import { useCancelTournament, useFinishTournament, useMyProfile, useRegisterCrew, useTournament, useWithdrawCrew } from '@/lib/queries';
import type { Tournament } from '@/lib/types';

const crest = (name: string) => name.split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase();

/** One cup: prize, teams as gold crests, crew registration; admins enter the result or cancel (0047). */
export default function TournamentDetails() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: cup, isError, refetch } = useTournament(id);
  const { data: me } = useMyProfile();
  const register = useRegisterCrew();
  const withdraw = useWithdrawCrew();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  // Which crew's button is busy, so the others don't spin too.
  const [busy, setBusy] = useState<string | null>(null);
  if (cup === null) {
    return (
      <Screen backdrop="lines" style={{ gap: 14 }}>
        <Header onBack={() => (router.canGoBack() ? router.back() : router.replace('/explore'))} backLabel={tr.common.back} title={tr.cup.name} />
        <T v="muted">{tr.cup.notFound}</T>
        <Button label={tr.cup.listTitle} onPress={() => router.replace('/tournaments')} />
      </Screen>
    );
  }
  if (!cup) return <Loading error={isError} onRetry={refetch} />;

  const onError = (e: Error) => setError(tr.cup.errors[e.message as keyof typeof tr.cup.errors] ?? tr.cup.errors.generic);
  const run = (crewId: string, m: typeof register, okText: string | null) => {
    setError(null); setDone(null); setBusy(crewId);
    m.mutate({ tournamentId: cup.id, crewId }, { onError, onSuccess: () => setDone(okText), onSettled: () => setBusy(null) });
  };
  const canRegister = cup.status === 'open' && cup.registrationDeadline.getTime() > Date.now();
  const canWithdraw = (cup.status === 'open' || cup.status === 'closed') && cup.registrationDeadline.getTime() > Date.now();
  const mine = cup.myCrews ?? [];

  return (
    <Screen backdrop="lines" style={{ gap: 14 }}>
      <Header onBack={() => (router.canGoBack() ? router.back() : router.replace('/explore'))} backLabel={tr.common.back} title={tr.cup.name} />
      <CupTile cup={cup} />
      <Card style={{ gap: space.md }}>
        <InfoRow icon="pin"><T v="body" style={{ fontSize: 14 }} accessibilityRole="link" onPress={() => router.push(`/pitch/${cup.pitch.id}`)}>
          {[cup.pitch.name, cup.pitch.district].filter(Boolean).join(' · ')}</T></InfoRow>
        <InfoRow icon="clock"><T v="body" style={{ fontSize: 14 }}>{formatLongDateTime(cup.startsAt)}</T></InfoRow>
        {cup.status === 'open' && cup.registrationDeadline.getTime() > Date.now() ? <InfoRow icon="calendar"><T v="body" style={{ fontSize: 14 }}>{tr.cup.deadline(formatDayTime(cup.registrationDeadline))}</T></InfoRow> : null}
        <InfoRow icon="info"><T v="small">{tr.cup.howItWorks}</T></InfoRow>
      </Card>

      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <T v="kicker">{tr.cup.teamsTitle}</T>
        <T v="kicker" color={colors.gold}>{tr.cup.teams(cup.teams.length, cup.teamCount)}</T>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {cup.teams.map((t) => {
          const place = cup.champion?.id === t.crewId ? tr.cup.champion : cup.runnerUp?.id === t.crewId ? tr.cup.runnerUp : null;
          return (
            <View key={t.crewId} accessible accessibilityLabel={[t.name, place, t.mine ? tr.cup.yourTeam : null].filter(Boolean).join(', ')} style={{ width: '23%', alignItems: 'center', gap: 4 }}>
              <AngledBox cut="shield" gradient={[colors.cardGoldA, colors.cardGoldB]} gradientAngle="diag" stroke={t.mine ? colors.accent : undefined}
                style={{ width: 56, height: 62, alignItems: 'center', justifyContent: 'center', paddingBottom: 8 }}>
                {place === tr.cup.champion ? <Icon name="trophy" size={22} color={colors.cardInk} /> : <T v="condensed" color={colors.cardInk}>{crest(t.name)}</T>}
              </AngledBox>
              <T v="small" style={{ fontSize: 12, textAlign: 'center' }} numberOfLines={2}>{t.name}</T>
            </View>
          );
        })}
        {Array.from({ length: Math.max(0, cup.teamCount - cup.teams.length) }, (_, i) => (
          <View key={`e${i}`} accessible accessibilityLabel={tr.cup.openSpot} style={{ width: '23%', alignItems: 'center', gap: 4 }}>
            <AngledBox cut="shield" stroke={colors.borderStrong} dashed style={{ width: 56, height: 62 }} />
            <T v="small" style={{ fontSize: 12 }}>{tr.cup.openSpot}</T>
          </View>
        ))}
      </View>

      {canRegister || mine.some((c) => c.registered) ? (
        <Stack gap={space.sm}>
          {mine.length === 0 ? <T v="small">{tr.cup.noCrew}</T> : null}
          {mine.map((c) => c.registered ? (
            canWithdraw ? <Button key={c.id} variant="secondary" label={tr.cup.withdraw(c.name)} loading={busy === c.id} disabled={!!busy}
              onPress={() => Alert.alert(tr.cup.withdrawTitle(c.name), tr.cup.withdrawBody, [
                { text: tr.common.cancel, style: 'cancel' },
                { text: tr.cup.withdrawConfirm, style: 'destructive', onPress: () => run(c.id, withdraw, null) },
              ])} /> : null
          ) : canRegister ? (
            <View key={c.id} style={{ gap: 4 }}>
              <Button variant="gold" label={`${tr.cup.register} · ${c.name}`} accessibilityLabel={tr.cup.registerA11y(c.name)} disabled={!c.bigEnough || !!busy}
                loading={busy === c.id} onPress={() => run(c.id, register, tr.cup.registeredDone(c.name))} />
              {!c.bigEnough ? <T v="small">{tr.cup.tooSmall(Number(cup.format[0]))}</T> : null}
            </View>
          ) : null)}
        </Stack>
      ) : null}
      {error ? <T v="smallBold" color={colors.danger}>{error}</T> : null}
      {done ? <T v="smallBold" color={colors.success}>{done}</T> : null}
      {me?.isAdmin ? <AdminActions cup={cup} /> : null}
    </Screen>
  );
}

/** Admins: champion and runner-up once the cup has started, or cancel it. */
function AdminActions({ cup }: { cup: Tournament }) {
  const finish = useFinishTournament();
  const cancel = useCancelTournament();
  const [champion, setChampion] = useState<string>();
  const [runnerUp, setRunnerUp] = useState<string>();
  const [error, setError] = useState<string | null>(null);
  if (cup.status !== 'open' && cup.status !== 'closed') return null;
  const onError = (e: Error) => setError(tr.cup.admin.errors[e.message as keyof typeof tr.cup.admin.errors] ?? tr.cup.admin.errors.generic);
  const started = cup.startsAt.getTime() <= Date.now();
  return (
    <Card style={{ gap: space.sm }}>
      {started && cup.teams.length > 0 ? (
        <>
          <T v="kicker">{tr.cup.admin.result}</T>
          <T v="small">{tr.cup.admin.pickChampion}</T>
          <ChipRow wrap>{cup.teams.map((t) => <Chip key={t.crewId} label={t.name} selected={champion === t.crewId} onPress={() => { setChampion(t.crewId); if (runnerUp === t.crewId) setRunnerUp(undefined); }} />)}</ChipRow>
          <T v="small">{tr.cup.admin.pickRunnerUp}</T>
          <ChipRow wrap>{cup.teams.filter((t) => t.crewId !== champion).map((t) => (
            <Chip key={t.crewId} label={t.name} selected={runnerUp === t.crewId} onPress={() => setRunnerUp(runnerUp === t.crewId ? undefined : t.crewId)} />
          ))}</ChipRow>
          <Button variant="gold" label={tr.cup.admin.saveResult} disabled={!champion} loading={finish.isPending}
            onPress={() => champion && finish.mutate({ tournamentId: cup.id, champion, runnerUp: runnerUp ?? null }, { onError })} />
        </>
      ) : null}
      <Button variant="ghost" label={tr.cup.admin.cancel} loading={cancel.isPending}
        onPress={() => Alert.alert(tr.cup.admin.cancelTitle, tr.cup.admin.cancelBody, [
          { text: tr.common.cancel, style: 'cancel' },
          { text: tr.cup.admin.cancel, style: 'destructive', onPress: () => cancel.mutate({ tournamentId: cup.id }, { onError }) },
        ])} />
      {error ? <T v="smallBold" color={colors.danger}>{error}</T> : null}
    </Card>
  );
}
