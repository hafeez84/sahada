import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { setAppMode } from '@/lib/mode';
import type { Pitch } from '@/lib/types';
import { setOwnerPitchId } from '@/lib/owner';
import { Chip, ChipRow } from './Chip';
import { T } from './T';
import { Button } from './Button';
import { Screen } from './Layout';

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
