import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { AngledBox, Button, Card, Icon, OwnerNoPitch, OwnerPendingBanner, OwnerPitchBar, Screen, StatusChip, T, Loading } from '@/components';
import { colors, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { upperTR } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { useOwnerAction, useOwnerPitch, usePitchTeam } from '@/lib/owner';
import { useMyProfile } from '@/lib/queries';
import { setAppMode } from '@/lib/mode';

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
 * removes), another facility, and the way to player mode ("Oynamaya geç!" for admins without a card).
 */
export default function OwnerPitch() {
  const router = useRouter();
  const loc = useMyLocation();
  const { pitches, pitch, pending, loading, isError, refetch } = useOwnerPitch(loc);
  const { data: team } = usePitchTeam(pending ? undefined : pitch?.id);
  const { data: me } = useMyProfile();
  const action = useOwnerAction();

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
                  onPress={() => action.mutate({ kind: 'remove', pitchId: pitch.id, userId: o.userId })} />
              ) : null}
            </Card>
          ))}
          {team.claims.length > 0 ? <T v="kicker">{tr.ownerMode.requests}</T> : null}
          {team.claims.map((c) => (
            <Card key={c.userId} highlight style={{ gap: space.sm }}>
              <T v="bodyBold">{c.name}</T>
              {c.note ? <T v="small">{c.note}</T> : null}
              <View style={{ flexDirection: 'row', gap: space.sm }}>
                <Button small label={tr.admin.approve} style={{ flex: 1 }} onPress={() => action.mutate({ kind: 'review', pitchId: pitch.id, userId: c.userId, approve: true })} />
                <Button small variant="secondary" label={tr.admin.reject} style={{ flex: 1 }} onPress={() => action.mutate({ kind: 'review', pitchId: pitch.id, userId: c.userId, approve: false })} />
              </View>
            </Card>
          ))}
          {action.error ? <T v="smallBold" color={colors.danger}>{tr.ownerMode.errors[action.error.message] ?? tr.ownerMode.errors.generic}</T> : null}
        </View>
      ) : null}

      {me?.isPlayer === false ? (
        <Card onPress={() => router.push({ pathname: '/profile-setup', params: { edit: '1', play: '1' } })}
          accessibilityLabel={`${tr.ownerMode.play.title} ${tr.ownerMode.play.body}`}
          style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.lg }}>
          <AngledBox cut="icon" fill={colors.surface2} style={{ width: 52, height: 48, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="shirt" size={24} color={colors.accent} />
          </AngledBox>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="condensed" style={{ fontSize: 22, lineHeight: 28 }}>{upperTR(tr.ownerMode.play.title)}</T>
            <T v="small">{tr.ownerMode.play.body}</T>
          </View>
          <Icon name="chevron" size={20} color={colors.textMuted} />
        </Card>
      ) : (
        <Button variant="secondary" label={tr.ownerMode.switchToPlayer} onPress={() => { setAppMode('player'); router.replace('/explore'); }} />
      )}
    </Screen>
  );
}
