import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, Chip, ChipRow, Header, Icon, Screen, SearchInput, StatusChip, StickyBottomBar, T } from '@/components';
import { colors, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatKm, lowerTR } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { usePitches } from '@/lib/queries';
import { setSelectedPitchId } from '@/lib/pitchSelection';

export default function PitchPicker() {
  const router = useRouter();
  const [chip, setChip] = useState(0);
  const loc = useMyLocation();
  const { data: pitches = [] } = usePitches(loc);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={110} style={{ gap: 12 }}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} />
        <T v="h1">{tr.create.pickTitle}</T>
        <View style={{ flexDirection: 'row' }}>
          <SearchInput label={tr.create.pickSearch} placeholder={tr.create.pickSearch} left={<Icon name="search" size={18} color={colors.textMuted} />} />
        </View>
        <ChipRow wrap>{tr.create.pickChips.map((c, i) => <Chip key={c} label={c} selected={chip === i} onPress={() => setChip(i)} />)}</ChipRow>
        {pitches.map((p) => (
          <Card key={p.id} onPress={() => { setSelectedPitchId(p.id); router.back(); }} accessibilityLabel={p.name} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}>
            <View style={{ width: 44, height: 44, borderRadius: radii.md, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="pin" size={20} color={colors.accent} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <T v="bodyBold">{p.name}</T>
              <T v="small">{formatKm(p.distanceKm)} · {p.indoor ? tr.explore.indoorShort : tr.explore.outdoorShort} · {p.pitchCount} {lowerTR(tr.create.pitch)}</T>
              {p.isPartner ? <StatusChip label={tr.match.autoBooking} /> : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Icon name="phone" size={13} color={colors.textMuted} />
                  <T v="small" style={{ fontSize: 12 }}>{tr.create.byPhone}</T>
                </View>
              )}
            </View>
          </Card>
        ))}
      </Screen>
      <StickyBottomBar row>
        <T v="small" style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>{tr.create.notListed}</T>
        <Button small variant="secondary" label={tr.create.addPitch} />
      </StickyBottomBar>
    </View>
  );
}
