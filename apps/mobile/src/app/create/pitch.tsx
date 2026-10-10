import { useDeferredValue, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AngledBox, Button, Card, Chip, ChipRow, ErrorState, Header, Icon, Screen, SearchInput, Segmented, StatusChip, StepTabs, StickyBottomBar, T } from '@/components';
import { PitchMap } from '@/components/PitchMap';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatKm, lowerTR } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { usePitchSearch, useToggleFavoritePitch } from '@/lib/queries';
import { setSelectedPitchId } from '@/lib/pitchSelection';
import type { Pitch } from '@/lib/types';

/** "★ 4,3 (12)" */
const ratingText = (p: Pitch) => `★ ${p.ratingAvg!.toFixed(1).replace('.', ',')} (${p.ratingCount})`;

// The card is one accessible element, so it has to say everything the badges show.
const a11y = (p: Pitch) =>
  [p.name, p.district || null, formatKm(p.distanceKm), p.ratingCount ? ratingText(p) : null,
   p.isPublic ? tr.create.publicFree : null, !p.verified ? tr.create.unverified : null].filter(Boolean).join(', ');

/** Icon + name, distance, rating and badges for the list cards. */
function PitchDetails({ p }: { p: Pitch }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <AngledBox cut="icon" fill={colors.surface2} style={{ width: 48, height: 44, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="pin" size={20} color={colors.gold} />
      </AngledBox>
      <View style={{ flex: 1, gap: 4 }}>
        <T v="condensed" style={{ fontSize: 19, lineHeight: 21 }}>{p.name}</T>
        <T v="small">
          {[formatKm(p.distanceKm), p.district || null, p.indoor ? tr.explore.indoorShort : tr.explore.outdoorShort, `${p.pitchCount} ${lowerTR(tr.create.pitch)}`].filter(Boolean).join(' · ')}
        </T>
        {p.ratingCount ? <T v="smallBold" color={colors.accent}>{ratingText(p)}</T> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
          {p.isPublic ? <StatusChip tone="light" icon={null} label={tr.create.publicFree} /> : p.isPartner ? <StatusChip label={tr.match.autoBooking} /> : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon name="phone" size={13} color={colors.textMuted} />
              <T v="small" style={{ fontSize: 12 }}>{tr.create.byPhone}</T>
            </View>
          )}
          {!p.verified ? <StatusChip tone="muted" icon={null} label={tr.create.unverified} /> : null}
        </View>
      </View>
    </View>
  );
}

/**
 * `first`: rendered by CreateMatch before any pitch is chosen — picking one reveals the form
 * underneath, and back closes the create flow. Otherwise it's the pushed "change pitch" route.
 * `fav`: opened from Favoriler — picking adds the pitch to favorites.
 */
export function PitchPicker({ first, fav }: { first?: boolean; fav?: boolean }) {
  const router = useRouter();
  // tr.create.pickChips: 0 nearest (no filter), 1 auto-booking partners, 2 indoor.
  const [chip, setChip] = useState(0);
  const [view, setView] = useState(0); // 0 map, 1 list
  const [q, setQ] = useState('');
  const query = useDeferredValue(q);
  const loc = useMyLocation();
  const { data: pitches = [], isLoading, isError, refetch } = usePitchSearch(loc, { q: query, partnerOnly: chip === 1, indoorOnly: chip === 2 });
  const toggleFavorite = useToggleFavoritePitch();
  const pick = (p: Pitch) => {
    if (fav) { toggleFavorite.mutate({ pitchId: p.id, on: true }); router.back(); return; }
    setSelectedPitchId(p.id);
    if (!first) router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen scroll={view === 1} bottomSpace={fav ? 0 : 110} style={{ gap: 12 }}>
        <Header onBack={() => router.back()} backIcon={first ? 'x' : 'back'} backLabel={first ? tr.common.close : tr.common.back}
          right={<View style={{ width: 190 }}><Segmented compact items={[tr.explore.map, tr.explore.list]} value={view} onChange={setView} /></View>} />
        <T v="h1">{fav ? tr.favorites.addPitch : tr.create.title}</T>
        {fav ? null : <StepTabs steps={tr.create.steps} step={0} />}
        {fav ? null : <T v="small" style={{ marginTop: -4 }}>{tr.create.pickTitle}</T>}
        <View style={{ flexDirection: 'row' }}>
          <SearchInput label={tr.create.pickSearch} placeholder={tr.create.pickSearch} value={q} onChangeText={setQ} left={<Icon name="search" size={18} color={colors.textMuted} />} />
        </View>
        <ChipRow wrap>{tr.create.pickChips.map((c, i) => <Chip key={c} label={c} selected={chip === i} onPress={() => setChip(i)} />)}</ChipRow>
        {isError && pitches.length === 0 ? <ErrorState onRetry={refetch} /> : null}
        {!isLoading && !isError && pitches.length === 0 ? <T v="muted" style={{ textAlign: 'center', marginTop: space.lg }}>{tr.create.pickEmpty}</T> : null}
        {view === 0 ? <PitchMap pitches={pitches} loc={loc} onPick={pick} /> : pitches.map((p) => (
          <Card key={p.id} onPress={() => pick(p)} accessibilityLabel={a11y(p)} style={{ paddingVertical: space.md }}>
            <PitchDetails p={p} />
          </Card>
        ))}
      </Screen>
      {fav ? null : (
        <StickyBottomBar row>
          <T v="small" style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>{tr.create.notListed}</T>
          <Button small variant="secondary" label={tr.create.addPitch} onPress={() => router.push('/create/add-pitch')} />
        </StickyBottomBar>
      )}
    </View>
  );
}

export default function PitchPickerRoute() {
  const { fav } = useLocalSearchParams<{ fav?: string }>();
  return <PitchPicker fav={fav === '1'} />;
}
