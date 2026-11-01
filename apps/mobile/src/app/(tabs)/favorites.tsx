import { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AngledBox, AvatarStack, Button, Card, Chip, ChipRow, ClubCrest, ErrorState, FavoriteButton, Icon, IconButton, Screen, Sheet, T } from '@/components';
import { colors, space, sizes } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayTime, formatKm, initials } from '@/lib/format';
import { shownKm, useMyLocation } from '@/lib/location';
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
  const { data: pitches = [], isPending: pitchesPending, isError: pitchesFailed, refetch: refetchPitches } = useFavoritePitches(loc);
  const { data: matches = [] } = useMatches(loc, { allCities: true });
  const { data: crews = [], isPending: crewsPending } = useMyCrews();
  const { data: favCrews = new Set<string>() } = useFavoriteCrewIds();
  const togglePitch = useToggleFavoritePitch();
  const toggleCrew = useToggleFavoriteCrew();
  const setClub = useSetFavClub();
  const [clubSheet, setClubSheet] = useState(false);
  // Each favorite pitch tile shows its next open match (lists come sorted by start time).
  const nextAt = (pitchId: string) => matches.find((m) => m.pitch.id === pitchId && m.status === 'open');
  // Hearts and the club save straight away; a failed save says so instead of silently snapping back.
  const onError = () => Alert.alert(tr.favorites.saveFailed);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={sizes.tabBar} style={{ gap: 12 }}>
        <T v="h1" style={{ marginTop: space.md }}>{tr.favorites.title}</T>

        <T v="kicker" style={{ marginTop: space.xs }}>{tr.favorites.crews}</T>
        <T v="small">{crews.length || crewsPending ? tr.favorites.crewsNote : tr.crews.empty}</T>
        {crews.map((c) => {
          const on = favCrews.has(c.id);
          return (
            <Card key={c.id} style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                {/* Gold crest with the crew's initials, like a club badge. */}
                <AngledBox cut="shield" gradient={[colors.cardGoldA, colors.cardGoldB]} gradientAngle="diag" style={styles.crest}>
                  <T v="condensed" color={colors.cardInk}>{c.name.split(' ').slice(0, 2).map((w) => w[0]).join('')}</T>
                </AngledBox>
                <View style={{ gap: 2, flex: 1 }}>
                  <T v="condensed" style={{ fontSize: 20, lineHeight: 22 }}>{c.name}</T>
                  <T v="small" style={{ fontSize: 12 }}>{c.meta}</T>
                </View>
                <FavoriteButton on={on} label={on ? tr.favorites.fav(c.name) : tr.favorites.notFav(c.name)} onPress={() => !toggleCrew.isPending && toggleCrew.mutate({ crewId: c.id, on: !on }, { onError })} />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                <AvatarStack items={c.members.map((m) => initials(m.firstName, m.lastName))} />
                <Pressable accessibilityRole="button" accessibilityLabel={tr.crews.createWith} onPress={() => router.push({ pathname: '/create', params: { crew: c.id, crewName: c.name } })}>
                  <AngledBox cut="button" gradient={[colors.accentFill, colors.accentFillDeep]} style={{ paddingHorizontal: 14, paddingVertical: 8 }}>
                    <T v="chip" color={colors.onAccent} style={{ fontSize: 14 }}>{tr.favorites.createWithShort}</T>
                  </AngledBox>
                </Pressable>
              </View>
            </Card>
          );
        })}

        <T v="kicker" style={{ marginTop: space.sm }}>{tr.favorites.pitches}</T>
        <T v="small">{tr.favorites.pitchesNote}</T>
        {pitchesFailed && !pitches.length ? <ErrorState onRetry={refetchPitches} />
          : pitchesPending ? null
          : pitches.length === 0 ? <T v="muted">{tr.favorites.pitchesEmpty}</T> : (
          <View style={styles.grid}>
            {pitches.map((p) => {
              const next = nextAt(p.id);
              return (
                <View key={p.id} style={styles.cell}>
                  <AngledBox cut="panel" fill={colors.panel} stroke={colors.line} style={styles.pitch}>
                    {/* The heart sits beside the tappable body, not inside it, so screen readers reach both. */}
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                      <Icon name="pin" size={20} color={colors.gold} />
                      <FavoriteButton on label={tr.favorites.fav(p.name)} onPress={() => !togglePitch.isPending && togglePitch.mutate({ pitchId: p.id, on: false }, { onError })} />
                    </View>
                    <Pressable onPress={() => router.push(next ? `/match/${next.id}` : `/pitch/${p.id}`)} style={{ gap: 4 }}
                      accessibilityRole="button" accessibilityLabel={`${p.name}, ${next ? tr.favorites.next(formatDayTime(next.startsAt)) : tr.favorites.noNext}`}>
                      <T v="condensed" style={{ fontSize: 17, lineHeight: 18 }} numberOfLines={2}>{p.name.replace(' Halı Saha', '')}</T>
                      <T v="small" style={{ fontSize: 12 }} numberOfLines={1}>{[formatKm(shownKm(loc, p.distanceKm)), p.district || null].filter(Boolean).join(' · ')}</T>
                      <T v="condensed" color={next ? colors.accent : colors.textMuted} style={{ fontSize: 13, lineHeight: 15 }} numberOfLines={1}>
                        {next ? tr.favorites.next(formatDayTime(next.startsAt)) : tr.favorites.noNext}
                      </T>
                    </Pressable>
                  </AngledBox>
                </View>
              );
            })}
          </View>
        )}
        <Button small variant="secondary" icon="plus" label={tr.favorites.addPitch} onPress={() => router.push('/create/pitch?fav=1')} />

        <T v="kicker" style={{ marginTop: space.sm }}>{tr.favorites.club}</T>
        <Card onPress={() => setClubSheet(true)} accessibilityLabel={`${tr.favorites.club}: ${profile?.favClub ?? tr.favorites.noClub}`}
          style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}>
          <ClubCrest club={profile?.favClub} />
          <T v="condensed" style={{ flex: 1, fontSize: 18 }}>{profile?.favClub ?? tr.favorites.pickClub}</T>
          <Icon name="chevron" size={18} color={colors.textMuted} />
        </Card>
      </Screen>
      {clubSheet ? (
        <Sheet onClose={() => setClubSheet(false)} label={tr.common.close} top={160}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T v="titleLg">{tr.favorites.clubSheet}</T>
            <IconButton icon="x" label={tr.common.close} onPress={() => setClubSheet(false)} />
          </View>
          <ChipRow wrap>
            {CLUBS.map((c) => <Chip key={c} label={c} leading={<ClubCrest club={c} size={18} />} selected={profile?.favClub === c} onPress={() => { setClub.mutate(c, { onError }); setClubSheet(false); }} />)}
          </ChipRow>
          {profile?.favClub ? <Button small variant="secondary" label={tr.favorites.clearClub} onPress={() => { setClub.mutate(null, { onError }); setClubSheet(false); }} /> : null}
        </Sheet>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  crest: { width: 48, height: 54, alignItems: 'center', justifyContent: 'center', paddingBottom: 6 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: space.sm },
  cell: { width: '48.5%' },
  pitch: { padding: 12, paddingRight: 16, gap: 4 },
});
