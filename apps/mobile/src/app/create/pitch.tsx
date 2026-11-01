import { useDeferredValue, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AngledBox, Button, Card, Chip, ChipRow, ErrorState, Header, Icon, IconButton, Screen, SearchInput, Segmented, StatusChip, StepTabs, T } from '@/components';
import { PitchMap } from '@/components/PitchMap';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatKm, lowerTR, pitchRating } from '@/lib/format';
import { shownKm, useMyLocation } from '@/lib/location';
import { usePitchSearch, useToggleFavoritePitch } from '@/lib/queries';
import { setSelectedPitchId } from '@/lib/pitchSelection';
import type { Pitch } from '@/lib/types';

/** "★ 4,3 (12)", or "★ 4,4 · Google (59)" until our players rate it; null when unrated. */
const ratingText = (p: Pitch) => {
  const r = pitchRating(p);
  return !r ? null : r.google ? tr.pitch.googleRatingShort(r.text, r.count) : `★ ${r.text} (${r.count})`;
};

// The card is one accessible element, so it has to say everything the badges show.
export const pitchA11y = (p: Pitch) =>
  [p.name, p.district || null, formatKm(p.distanceKm), ratingText(p),
   p.isPublic ? tr.create.publicFree : null, p.liveUrl ? tr.pitch.liveA11y : null, !p.verified ? tr.create.unverified : null].filter(Boolean).join(', ');

/** Icon + name, distance, rating and badges for the list cards. */
export function PitchDetails({ p }: { p: Pitch }) {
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
        {ratingText(p) ? <T v="smallBold" color={colors.accent}>{ratingText(p)}</T> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
          {p.isPublic ? <StatusChip tone="light" icon={null} label={tr.create.publicFree} /> : p.isPartner ? <StatusChip icon="shield" label={tr.explore.partner} /> : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Icon name="phone" size={13} color={colors.textMuted} />
              <T v="small" style={{ fontSize: 12 }}>{tr.create.byPhone}</T>
            </View>
          )}
          {p.liveUrl ? <StatusChip tone="live" icon="video" label={tr.pitch.live} /> : null}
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
  const { data: found = [], isLoading, isError, refetch } = usePitchSearch(loc, { q: query, partnerOnly: chip === 1, indoorOnly: chip === 2 });
  const pitches = found.map((p) => ({ ...p, distanceKm: shownKm(loc, p.distanceKm) }));
  const toggleFavorite = useToggleFavoritePitch();
  const pick = (p: Pitch) => {
    if (fav) { toggleFavorite.mutate({ pitchId: p.id, on: true }); router.back(); return; }
    setSelectedPitchId(p.id);
    if (!first) router.back();
  };

  return (
    <Screen scroll={view === 1} style={{ gap: 12 }}>
      {/* "Saha ekle" sits up here, not in a bottom bar, so it never covers the map or the list. */}
      <Header onBack={() => router.back()} backIcon={first ? 'x' : 'back'} backLabel={first ? tr.common.close : tr.common.back}
        right={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <View style={{ width: 170 }}><Segmented compact items={[tr.explore.map, tr.explore.list]} value={view} onChange={setView} /></View>
            {fav ? null : <IconButton icon="plus" label={tr.create.addPitch} onPress={() => router.push('/create/add-pitch')} />}
          </View>
        } />
      <T v="h1">{fav ? tr.favorites.addPitch : tr.create.title}</T>
      {fav ? null : <StepTabs steps={tr.create.steps} step={0} />}
      {fav ? null : <T v="small" style={{ marginTop: -4 }}>{tr.create.pickTitle}</T>}
      <SearchInput label={tr.create.pickSearch} placeholder={tr.create.pickSearch} value={q} onChangeText={setQ} left={<Icon name="search" size={18} color={colors.textMuted} />} />
      <ChipRow wrap>{tr.create.pickChips.map((c, i) => <Chip key={c} label={c} selected={chip === i} onPress={() => setChip(i)} />)}</ChipRow>
      {isError && pitches.length === 0 ? <ErrorState onRetry={refetch} /> : null}
      {!isLoading && !isError && pitches.length === 0 ? (
        <View style={{ alignItems: 'center', gap: space.sm, marginTop: space.lg }}>
          <T v="muted" style={{ textAlign: 'center' }}>{tr.create.pickEmpty}</T>
          {fav ? null : <Button small variant="secondary" icon="plus" label={tr.create.addPitch} onPress={() => router.push('/create/add-pitch')} />}
        </View>
      ) : null}
      {view === 0 ? <PitchMap pitches={pitches} loc={loc} onPick={pick} browse={!query.trim() && chip === 0} /> : pitches.map((p) => (
        <Card key={p.id} onPress={() => pick(p)} accessibilityLabel={pitchA11y(p)} style={{ paddingVertical: space.md }}>
          <PitchDetails p={p} />
        </Card>
      ))}
    </Screen>
  );
}

export default function PitchPickerRoute() {
  const { fav } = useLocalSearchParams<{ fav?: string }>();
  return <PitchPicker fav={fav === '1'} />;
}
