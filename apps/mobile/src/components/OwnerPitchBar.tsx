import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { setAppMode } from '@/lib/mode';
import type { Pitch } from '@/lib/types';
import { setOwnerPitchId } from '@/lib/owner';
import { Chip, ChipRow } from './Chip';
import { T } from './T';
import { Button } from './Button';
import { Screen } from './Layout';
import { AngledBox } from './Angled';
import { Icon } from './Icon';

/** Owner tabs' title, plus a pitch switch for owners of more than one pitch. */
export function OwnerPitchBar({ title, pitches, pitch }: { title: string; pitches: Pitch[]; pitch: Pitch }) {
  return (
    <View style={{ gap: space.sm, marginTop: space.md }}>
      <T v="h1">{title}</T>
      {pitches.length > 1 ? (
        <ChipRow>{pitches.map((p) => <Chip key={p.id} label={p.name.replace(' Halı Saha', '')} selected={p.id === pitch.id} onPress={() => setOwnerPitchId(p.id)} />)}</ChipRow>
      ) : <T v="muted">{pitch.name}</T>}
    </View>
  );
}

/** While the claim is under review: everything the owner prepares waits for approval (10m). */
export function OwnerPendingBanner({ note }: { note?: string }) {
  return (
    <AngledBox cut="panel" fill="transparent" stroke={colors.gold} dashed style={{ flexDirection: 'row', gap: space.md, padding: space.md }}>
      <Icon name="clock" size={20} color={colors.gold} />
      <View style={{ flex: 1, gap: 2 }}>
        <T v="bodyBold">{tr.ownerMode.pendingTitle}</T>
        <T v="small">{note ?? tr.ownerMode.pendingBody}</T>
      </View>
    </AngledBox>
  );
}

/** Owner mode without a verified pitch (removed, or the pitch was taken down): back to player mode. */
export function OwnerNoPitch() {
  const router = useRouter();
  return (
    <Screen backdrop="lines" style={{ gap: 14, justifyContent: 'center' }}>
      <T v="muted">{tr.owner.empty}</T>
      <Button label={tr.ownerMode.switchToPlayer} onPress={() => { setAppMode('player'); router.replace('/explore'); }} />
    </Screen>
  );
}
