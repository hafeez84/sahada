import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { AvatarStack, Button, Card, Chip, ChipRow, FavoriteButton, Icon, IconButton, MatchCard, Screen, Sheet, T } from '@/components';
import { colors, radii, space, sizes } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatKm, initials } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { CLUBS } from '@/lib/profileOptions';
import {
  useFavoriteCrewIds, useFavoritePitches, useMatches, useMyCrews, useMyProfile, useSetFavClub,
  useToggleFavoriteCrew, useToggleFavoritePitch,
} from '@/lib/queries';

/** Favoriler (replaced Ekipler): supported club, favorite pitches + their matches, crews with a heart. */
export default function Favorites() {
  const router = useRouter();
  const loc = useMyLocation();
  const { data: profile } = useMyProfile();
  const { data: pitches = [] } = useFavoritePitches(loc);
  const { data: matches = [] } = useMatches(loc);
  const { data: crews = [] } = useMyCrews();
  const { data: favCrews = new Set<string>() } = useFavoriteCrewIds();
  const togglePitch = useToggleFavoritePitch();
  const toggleCrew = useToggleFavoriteCrew();
  const setClub = useSetFavClub();
  const [clubSheet, setClubSheet] = useState(false);
  const favIds = new Set(pitches.map((p) => p.id));
  const atFavorites = matches.filter((m) => favIds.has(m.pitch.id));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={sizes.tabBar} style={{ gap: 12 }}>
        <T v="h1" style={{ marginTop: space.md }}>{tr.favorites.title}</T>

        <T v="title">{tr.favorites.club}</T>
        <Card onPress={() => setClubSheet(true)} accessibilityLabel={`${tr.favorites.club}: ${profile?.favClub ?? tr.favorites.noClub}`}
          style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}>
          <View style={{ width: 40, height: 40, borderRadius: radii.md, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="shield" size={20} color={colors.accent} />
          </View>
          <T v="bodyBold" style={{ flex: 1 }}>{profile?.favClub ?? tr.favorites.pickClub}</T>
          <Icon name="chevron" size={18} color={colors.textMuted} />
        </Card>

        <T v="title" style={{ marginTop: space.sm }}>{tr.favorites.pitches}</T>
        <T v="small">{tr.favorites.pitchesNote}</T>
        {pitches.length === 0 ? <T v="muted">{tr.favorites.pitchesEmpty}</T> : pitches.map((p) => (
          <Card key={p.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}>
            <View style={{ width: 40, height: 40, borderRadius: radii.md, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="pin" size={20} color={colors.accent} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="bodyBold">{p.name}</T>
              <T v="small">{[formatKm(p.distanceKm), p.district || null].filter(Boolean).join(' · ')}</T>
            </View>
            <FavoriteButton on label={tr.favorites.fav(p.name)} onPress={() => togglePitch.mutate({ pitchId: p.id, on: false })} />
          </Card>
        ))}
        <Button small variant="secondary" icon="plus" label={tr.favorites.addPitch} onPress={() => router.push('/create/pitch?fav=1')} />

        {atFavorites.length > 0 ? <T v="title" style={{ marginTop: space.sm }}>{tr.favorites.matchesAt}</T> : null}
        {atFavorites.map((m) => <MatchCard key={m.id} match={m} onPress={() => router.push(`/match/${m.id}`)} />)}

        <T v="title" style={{ marginTop: space.sm }}>{tr.favorites.crews}</T>
        <T v="small">{crews.length ? tr.favorites.crewsNote : tr.crews.empty}</T>
        {crews.map((c) => {
          const on = favCrews.has(c.id);
          return (
            <Card key={c.id}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <View style={{ gap: 2, flex: 1 }}>
                  <T v="title">{c.name}</T>
                  <T v="small">{c.meta}</T>
                </View>
                <FavoriteButton on={on} label={on ? tr.favorites.fav(c.name) : tr.favorites.notFav(c.name)} onPress={() => toggleCrew.mutate({ crewId: c.id, on: !on })} />
              </View>
              <AvatarStack items={c.members.map((m) => initials(m.firstName, m.lastName))} />
              <Button small label={tr.crews.createWith} onPress={() => router.push('/create')} />
            </Card>
          );
        })}
      </Screen>
      {clubSheet ? (
        <Sheet onClose={() => setClubSheet(false)} label={tr.common.close} top={160}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T v="titleLg">{tr.favorites.clubSheet}</T>
            <IconButton icon="x" label={tr.common.close} onPress={() => setClubSheet(false)} />
          </View>
          <ChipRow wrap>
            {CLUBS.map((c) => <Chip key={c} label={c} selected={profile?.favClub === c} onPress={() => { setClub.mutate(c); setClubSheet(false); }} />)}
          </ChipRow>
          {profile?.favClub ? <Button small variant="secondary" label={tr.favorites.clearClub} onPress={() => { setClub.mutate(null); setClubSheet(false); }} /> : null}
        </Sheet>
      ) : null}
    </View>
  );
}
