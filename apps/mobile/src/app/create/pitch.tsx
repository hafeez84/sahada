import { useDeferredValue, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, Chip, ChipRow, Header, Icon, Screen, SearchInput, StatusChip, StickyBottomBar, T } from '@/components';
import { colors, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatKm, lowerTR } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { usePitchSearch } from '@/lib/queries';
import { setSelectedPitchId } from '@/lib/pitchSelection';
import type { Pitch } from '@/lib/types';

/** "★ 4,3 (12)" */
const ratingText = (p: Pitch) => `★ ${p.ratingAvg!.toFixed(1).replace('.', ',')} (${p.ratingCount})`;

// The card is one accessible element, so it has to say everything the badges show.
const a11y = (p: Pitch) =>
  [p.name, p.district || null, formatKm(p.distanceKm), p.ratingCount ? ratingText(p) : null,
   p.pending ? tr.create.pendingReview : !p.verified ? tr.create.unverified : null].filter(Boolean).join(', ');

export default function PitchPicker() {
  const router = useRouter();
  // tr.create.pickChips: 0 nearest (no filter), 1 auto-booking partners, 2 indoor.
  const [chip, setChip] = useState(0);
  const [q, setQ] = useState('');
  const query = useDeferredValue(q);
  const loc = useMyLocation();
  const { data: pitches = [], isLoading } = usePitchSearch(loc, { q: query, partnerOnly: chip === 1, indoorOnly: chip === 2 });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={110} style={{ gap: 12 }}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} />
        <T v="h1">{tr.create.pickTitle}</T>
        <View style={{ flexDirection: 'row' }}>
          <SearchInput label={tr.create.pickSearch} placeholder={tr.create.pickSearch} value={q} onChangeText={setQ} left={<Icon name="search" size={18} color={colors.textMuted} />} />
        </View>
        <ChipRow wrap>{tr.create.pickChips.map((c, i) => <Chip key={c} label={c} selected={chip === i} onPress={() => setChip(i)} />)}</ChipRow>
        {!isLoading && pitches.length === 0 ? <T v="muted" style={{ textAlign: 'center', marginTop: space.lg }}>{tr.create.pickEmpty}</T> : null}
        {pitches.map((p) => (
          <Card key={p.id} onPress={() => { setSelectedPitchId(p.id); router.back(); }} accessibilityLabel={a11y(p)} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}>
            <View style={{ width: 44, height: 44, borderRadius: radii.md, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="pin" size={20} color={colors.accent} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <T v="bodyBold">{p.name}</T>
              <T v="small">
                {[formatKm(p.distanceKm), p.district || null, p.indoor ? tr.explore.indoorShort : tr.explore.outdoorShort, `${p.pitchCount} ${lowerTR(tr.create.pitch)}`].filter(Boolean).join(' · ')}
              </T>
              {p.ratingCount ? <T v="smallBold" color={colors.accent}>{ratingText(p)}</T> : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
                {p.isPartner ? <StatusChip label={tr.match.autoBooking} /> : (
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Icon name="phone" size={13} color={colors.textMuted} />
                    <T v="small" style={{ fontSize: 12 }}>{tr.create.byPhone}</T>
                  </View>
                )}
                {p.pending ? <StatusChip tone="muted" icon={null} label={tr.create.pendingReview} />
                  : !p.verified ? <StatusChip tone="muted" icon={null} label={tr.create.unverified} /> : null}
              </View>
            </View>
          </Card>
        ))}
      </Screen>
      <StickyBottomBar row>
        <T v="small" style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>{tr.create.notListed}</T>
        <Button small variant="secondary" label={tr.create.addPitch} onPress={() => router.push('/create/add-pitch')} />
      </StickyBottomBar>
    </View>
  );
}
