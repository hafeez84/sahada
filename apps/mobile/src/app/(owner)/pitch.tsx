import { Alert, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, ClaimPrepared, Icon, OwnerNoPitch, OwnerPendingBanner, OwnerPitchBar, PlayerModeCard, Screen, StatusChip, T, Loading } from '@/components';
import { colors, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { upperTR } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { ownerError, setOwnerFlash, useOwnerAction, useOwnerPitch, usePitchTeam, type OwnerAction } from '@/lib/owner';
import { signOut } from '@/lib/auth';

function Row({ label, meta, onPress }: { label: string; meta?: string; onPress?: () => void }) {
  return (
    <Card onPress={onPress} accessibilityLabel={[label, meta].filter(Boolean).join(', ')}
      style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, opacity: onPress ? 1 : 0.6 }}>
      <T v="bodyBold" style={{ flex: 1 }}>{label}</T>
      {meta ? <T v="small">{meta}</T> : null}
      {onPress ? <Icon name="chevron" size={18} color={colors.textMuted} /> : null}
    </Card>
  );
}

/**
 * Owner mode → Tesis: the facility and its claim status, the people who run it (Sahip approves and
 * removes), another facility, the player-mode card ("Oynamaya geç!" for admins without a card) and sign out.
 */
export default function OwnerPitch() {
  const router = useRouter();
  const loc = useMyLocation();
  const { pitches, pitch, pending, loading, isError, refetch } = useOwnerPitch(loc);
  const { data: team, isError: teamError, refetch: refetchTeam } = usePitchTeam(pending ? undefined : pitch?.id);
  const action = useOwnerAction();
  const run = (a: OwnerAction, done: string) => action.mutate(a, { onSuccess: () => setOwnerFlash(done) });
  // The row whose request is running shows the spinner; every team button waits for it.
  const v = action.isPending ? action.variables : undefined;
  const busy = (userId: string, approve?: boolean) => !!v && 'userId' in v && v.userId === userId && (!('approve' in v) || v.approve === approve);

  if (loading || isError) return <Loading error={isError} onRetry={refetch} />;
  if (!pitch) return <OwnerNoPitch />;

  return (
    <Screen backdrop="lines" bottomSpace={sizes.tabBar} style={{ gap: 14 }}>
      <OwnerPitchBar title={tr.ownerMode.tabs.pitch} pitches={pitches} pitch={pitch} />
      <Card style={{ gap: space.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <View style={{ flex: 1 }}>
            <T v="condensed" style={{ fontSize: 22, lineHeight: 28 }}>{upperTR(pitch.name)}</T>
            <T v="small">{[pitch.district || null, pitch.city].filter(Boolean).join(', ')}</T>
          </View>
          <StatusChip label={pending ? tr.ownerMode.claimPending : tr.ownerMode.claimVerified} tone={pending ? 'accent' : 'success'} icon={pending ? 'clock' : 'check'} />
        </View>
        {pitch.isPartner ? <StatusChip label={tr.ownerMode.partner} tone="success" icon="shield" /> : null}
      </Card>
      {pending ? <OwnerPendingBanner /> : null}

      <T v="kicker">{tr.ownerMode.manage}</T>
      <Row label={tr.ownerMode.pitchInfo} meta={pending ? tr.ownerMode.afterApproval : undefined}
        onPress={pending ? undefined : () => router.push(`/settings/pitch/${pitch.id}`)} />
      <Row label={tr.ownerMode.otherPitch} onPress={() => router.push('/settings/claim')} />

      {team ? (
        <View style={{ gap: space.sm }}>
          <T v="kicker">{tr.ownerMode.team}</T>
          {team.owners.map((o) => (
            <Card key={o.userId} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="bodyBold">{o.me ? `${o.name} (${tr.ownerMode.you})` : o.name}</T>
                <T v="small">{o.role === 'sahip' ? tr.ownerMode.sahip : tr.ownerMode.yonetici}</T>
              </View>
              {team.iAmSahip && o.role === 'yonetici' ? (
                <Button small variant="secondary" label={tr.ownerMode.remove} accessibilityLabel={tr.ownerMode.removeA11y(o.name)}
                  loading={busy(o.userId)} disabled={action.isPending}
                  onPress={() => Alert.alert(tr.ownerMode.removeTitle(o.name), tr.ownerMode.removeBody, [
                    { text: tr.common.cancel, style: 'cancel' },
                    { text: tr.ownerMode.remove, style: 'destructive', onPress: () => run({ kind: 'remove', pitchId: pitch.id, userId: o.userId }, tr.ownerMode.flash.removed(o.name)) },
                  ])} />
              ) : null}
            </Card>
          ))}
          {team.claims.length > 0 ? <T v="kicker">{tr.ownerMode.requests}</T> : null}
          {team.claims.map((c) => (
            <Card key={c.userId} highlight style={{ gap: space.sm }}>
              <T v="bodyBold">{c.name}</T>
              {c.note ? <T v="small">{c.note}</T> : null}
              <ClaimPrepared pitchId={pitch.id} userId={c.userId} />
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Button small label={tr.admin.approve} style={{ flex: 1 }} loading={busy(c.userId, true)} disabled={action.isPending} onPress={() => run({ kind: 'review', pitchId: pitch.id, userId: c.userId, approve: true }, tr.ownerMode.flash.approved(c.name))} />
                <Button small variant="secondary" label={tr.admin.reject} style={{ flex: 1 }} loading={busy(c.userId, false)} disabled={action.isPending}
                  onPress={() => Alert.alert(tr.ownerMode.rejectTitle(c.name), tr.ownerMode.rejectBody, [
                    { text: tr.common.cancel, style: 'cancel' },
                    { text: tr.admin.reject, style: 'destructive', onPress: () => run({ kind: 'review', pitchId: pitch.id, userId: c.userId, approve: false }, tr.ownerMode.flash.rejected(c.name)) },
                  ])} />
              </View>
            </Card>
          ))}
          {action.error ? <T v="smallBold" color={colors.danger}>{ownerError(action.error.message)}</T> : null}
        </View>
      ) : teamError ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <T v="small" style={{ flex: 1 }}>{tr.ownerMode.teamFailed}</T>
          <Button small variant="secondary" label={tr.common.retry} onPress={() => refetchTeam()} />
        </View>
      ) : null}

      <T v="kicker">{tr.ownerMode.mode}</T>
      <PlayerModeCard />
      <Button variant="ghost" small label={tr.settings.logout} onPress={async () => { await signOut(); router.replace('/welcome'); }} />
    </Screen>
  );
}
