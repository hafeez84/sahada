import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { setAppMode } from '@/lib/mode';
import type { Pitch } from '@/lib/types';
import { setOwnerFlash, setOwnerPitchId, useClaimPrepared, useOwnerFlash, useRejectedClaim } from '@/lib/owner';
import { signOut } from '@/lib/auth';
import { useMyProfile } from '@/lib/queries';
import { Chip, ChipRow } from './Chip';
import { T } from './T';
import { Button } from './Button';
import { Screen } from './Layout';
import { AngledBox } from './Angled';
import { ChoiceCard } from './ChoiceCard';
import { Icon } from './Icon';
import { IconButton } from './IconButton';
import { Card } from './Card';
import { upperTR } from '@/lib/format';

/** Owner tabs' title with notifications and settings (an admin without a card has no Profil tab), plus a
 *  pitch switch for owners of more than one pitch, and what the last owner action did (setOwnerFlash). */
export function OwnerPitchBar({ title, pitches, pitch }: { title: string; pitches: Pitch[]; pitch: Pitch }) {
  const router = useRouter();
  const flash = useOwnerFlash();
  return (
    <View style={{ gap: space.sm, marginTop: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <T v="h1" style={{ flex: 1 }}>{title}</T>
        <IconButton icon="bell" label={tr.common.notifications} onPress={() => router.push('/notifications')} />
        <IconButton icon="settings" label={tr.common.settings} onPress={() => router.push('/settings')} />
      </View>
      {pitches.length > 1 ? (
        <ChipRow>{pitches.map((p) => <Chip key={p.id} label={p.name.replace(' Halı Saha', '')} selected={p.id === pitch.id} onPress={() => setOwnerPitchId(p.id)} />)}</ChipRow>
      ) : <T v="muted">{pitch.name}</T>}
      {flash ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, borderColor: colors.success }}>
          <Icon name="check" size={20} color={colors.success} />
          <T v="body" style={{ flex: 1 }}>{flash}</T>
          <IconButton icon="x" label={tr.common.close} onPress={() => setOwnerFlash(null)} />
        </Card>
      ) : null}
    </View>
  );
}

/** While the claim is under review: everything the owner prepares waits for approval (10m). */
export function OwnerPendingBanner({ title, note }: { title?: string; note?: string }) {
  return (
    <AngledBox cut="panel" fill="transparent" stroke={colors.gold} dashed style={{ flexDirection: 'row', gap: space.md, padding: space.md }}>
      <Icon name="clock" size={20} color={colors.gold} />
      <View style={{ flex: 1, gap: 2 }}>
        <T v="bodyBold">{title ?? tr.ownerMode.pendingTitle}</T>
        <T v="small">{note ?? tr.ownerMode.pendingBody}</T>
      </View>
    </AngledBox>
  );
}

/** Owner mode with nothing to manage: a claim was rejected (10m), or the pitch was removed. Another
 *  facility, player mode ("Oynamaya geç!" for an admin without a card), or sign out. */
export function OwnerNoPitch() {
  const router = useRouter();
  const { data: rejected } = useRejectedClaim();
  return (
    <Screen backdrop="lines" style={{ gap: 14, justifyContent: 'center' }}>
      {rejected ? (
        <View style={{ gap: space.sm }}>
          {rejected.pitchName ? <T v="kicker">{upperTR(rejected.pitchName)}</T> : null}
          <T v="h1">{tr.ownerMode.rejected.title}</T>
          <T v="muted">{tr.ownerMode.rejected.body}</T>
          <Card style={{ flexDirection: 'row', gap: space.md }}>
            <Icon name="info" size={20} color={colors.textMuted} />
            <T v="small" style={{ flex: 1 }}>{tr.ownerMode.rejected.help}</T>
          </Card>
        </View>
      ) : <T v="muted">{tr.owner.empty}</T>}
      <Button label={rejected ? tr.ownerMode.rejected.other : tr.owner.signupTitle} onPress={() => router.push('/settings/claim')} />
      <PlayerModeCard />
      <Button variant="ghost" small label={tr.settings.logout} onPress={async () => { await signOut(); router.replace('/welcome'); }} />
    </Screen>
  );
}

/** Owner → player: "Oynamaya geç!" for an admin without a card (fills in the player profile), else
 *  straight to player mode. */
export function PlayerModeCard() {
  const router = useRouter();
  const { data: me } = useMyProfile();
  return me?.isPlayer === false
    ? <ChoiceCard icon="shirt" title={tr.ownerMode.play.title} body={tr.ownerMode.play.body}
        onPress={() => router.push({ pathname: '/profile-setup', params: { edit: '1', play: '1' } })} />
    : <ChoiceCard icon="shirt" title={tr.ownerMode.toPlayer.title} body={tr.ownerMode.toPlayer.body}
        onPress={() => { setAppMode('player'); router.replace('/explore'); }} />;
}

/** On a claim card (Yönetim, Tesis): what the claimant prepared, which approval publishes (10m). */
export function ClaimPrepared({ pitchId, userId }: { pitchId: string; userId: string }) {
  const { data } = useClaimPrepared(pitchId, userId);
  if (!data) return null;
  const account = data.isPlayer ? tr.ownerMode.prepared.player : tr.ownerMode.prepared.newAdmin;
  if (data.hours + data.matches === 0) return <T v="small">{`${account} · ${tr.ownerMode.prepared.none}`}</T>;
  return (
    <AngledBox cut="panel" fill="transparent" stroke={colors.gold} dashed style={{ gap: 2, padding: space.md }}>
      <T v="kicker" color={colors.gold}>{tr.ownerMode.prepared.title}</T>
      <T v="bodyBold">{tr.ownerMode.prepared.counts(data.hours, data.matches)}</T>
      {data.fields.length ? <T v="small">{tr.ownerMode.prepared.fields(data.fields.join(', '))}</T> : null}
      <T v="small">{`${account} · ${tr.ownerMode.prepared.note}`}</T>
    </AngledBox>
  );
}
