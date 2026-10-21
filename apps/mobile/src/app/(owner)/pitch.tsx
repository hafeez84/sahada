import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, Icon, OwnerNoPitch, OwnerPitchBar, Screen, StatusChip, T, Loading } from '@/components';
import { colors, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useMyLocation } from '@/lib/location';
import { useOwnerAction, useOwnerPitch, usePitchTeam } from '@/lib/owner';
import { setAppMode } from '@/lib/mode';

/** Owner mode → Tesis: pitch details, the people who run it (Sahip approves and removes), back to player mode. */
export default function OwnerPitch() {
  const router = useRouter();
  const loc = useMyLocation();
  const { pitches, pitch, loading, isError, refetch } = useOwnerPitch(loc);
  const { data: team } = usePitchTeam(pitch?.id);
  const action = useOwnerAction();

  if (loading || isError) return <Loading error={isError} onRetry={refetch} />;
  if (!pitch) return <OwnerNoPitch />;

  return (
    <Screen backdrop="lines" bottomSpace={sizes.tabBar} style={{ gap: 14 }}>
      <OwnerPitchBar title={tr.ownerMode.tabs.pitch} pitches={pitches} pitch={pitch} />
      <StatusChip label={pitch.isPartner ? tr.ownerMode.partner : tr.ownerMode.notPartnerShort} tone={pitch.isPartner ? 'success' : 'muted'} icon={pitch.isPartner ? 'shield' : null} />
      <Card onPress={() => router.push(`/settings/pitch/${pitch.id}`)} accessibilityLabel={tr.ownerMode.pitchInfo}
        style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}>
        <Icon name="pin" size={20} color={colors.gold} />
        <T v="bodyBold" style={{ flex: 1 }}>{tr.ownerMode.pitchInfo}</T>
        <Icon name="chevron" size={18} color={colors.textMuted} />
      </Card>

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

      <Button variant="secondary" label={tr.ownerMode.switchToPlayer} onPress={() => { setAppMode('player'); router.replace('/explore'); }} />
    </Screen>
  );
}
