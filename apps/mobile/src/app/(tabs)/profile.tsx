import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { AngledBox, Button, Card, ChoiceCard, Icon, IconButton, NoticeBox, OyundaCard, PlayerCard, Screen, StatTile, StatusChip, T, Loading } from '@/components';
import { colors, space, sizes } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatLongDateTime, inTR, initials, publicName } from '@/lib/format';
import { OWNER_HOME, setAppMode } from '@/lib/mode';
import { useAppFlag, useMyCrews, useMyPitches, useMyProfile, usePlayerCard, usePublicProfile } from '@/lib/queries';
import { useAuthState } from '@/lib/auth';
import { useMyLocation } from '@/lib/location';
import { POSITIONS } from '@/lib/profileOptions';
import { avatarUrl } from '@/lib/supabase';

export default function Profile() {
  const router = useRouter();
  const { data: profile, isError, refetch } = useMyProfile();
  const { data: crews = [] } = useMyCrews();
  const auth = useAuthState();
  const { data: card } = usePlayerCard(auth.status === 'ready' ? auth.session.user.id : undefined);
  // Organized and MVP counts come from the same view other players get of me (public_profile).
  const { data: pub } = usePublicProfile(auth.status === 'ready' ? auth.session.user.id : undefined);
  const { width } = useWindowDimensions();
  // Supabase switches (app_config): hide a feature without a new build.
  const showShare = useAppFlag('share_card', true);
  const showOyunda = useAppFlag('oyunda', true);
  const stat = (value: string, label: string, color?: string) => <StatTile key={label} value={value} label={label} color={color} />;

  if (!profile) return <Loading error={isError} onRetry={refetch} />;
  const positionsText = profile.positions
    .map((p) => tr.auth.positions[POSITIONS.indexOf(p as (typeof POSITIONS)[number])])
    .filter(Boolean).join(', ');

  return (
    <Screen backdrop="lines" bottomSpace={sizes.tabBar} style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.md }}>
        <T v="h1">{tr.profile.title}</T>
        <IconButton icon="settings" label={tr.common.settings} onPress={() => router.push('/settings')} />
      </View>
      {profile.pausedUntil ? <NoticeBox icon="info" tone="danger">{tr.pause.banner(formatLongDateTime(profile.pausedUntil))}</NoticeBox> : null}
      {card ? (
        <PlayerCard card={card} name={publicName(profile.firstName, profile.lastName)} initials={initials(profile.firstName, profile.lastName)}
          photoUri={profile.photoPath ? avatarUrl(profile.photoPath) : null} avatar={profile.avatar} width={Math.min(240, width - 2 * sizes.screenPad)} />
      ) : null}
      <View style={{ alignItems: 'center', gap: 2 }}>
        {card ? (
          <T v="small" style={{ fontSize: 13, textAlign: 'center' }}>
            {card.raters ? tr.card.fromMates(card.raters) : tr.card.start}
            {profile.verified ? <T v="smallBold" color={colors.success} style={{ fontSize: 13 }}>{` · ${tr.profile.verifiedShort}`}</T> : null}
          </T>
        ) : null}
        {card && showShare ? (
          <T v="smallBold" color={colors.gold} style={{ fontSize: 13, textDecorationLine: 'underline', paddingVertical: space.xs }}
            accessibilityRole="button" onPress={() => router.push('/share-card')}>{tr.card.share}</T>
        ) : null}
        {showOyunda && profile.games.length === 0 && Object.keys(profile.gamerTags).length === 0 ? (
          <T v="smallBold" color={colors.gold} style={{ fontSize: 13, textDecorationLine: 'underline', paddingVertical: space.xs }}
            accessibilityRole="button" onPress={() => router.push('/oyunda')}>{tr.oyunda.add}</T>
        ) : null}
        <T v="kicker" color={colors.text} style={{ fontSize: 15, letterSpacing: 1, textAlign: 'center' }}>
          {[pub?.age != null ? tr.match.ageShort(pub.age) : null, tr.profile.inCity(positionsText, inTR(profile.city), profile.monthsSinceJoined)].filter(Boolean).join(' · ')}
        </T>
        {profile.favClub ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Icon name="heart" size={14} color={colors.accent} filled />
            <T v="smallBold">{profile.favClub}</T>
          </View>
        ) : null}
      </View>
      <View style={styles.grid}>
        {stat(String(profile.matchesPlayed), tr.profile.matches)}
        {stat(profile.reliabilityPct == null ? tr.player.new : `%${profile.reliabilityPct}`, tr.profile.attendance, colors.success)}
        {stat(profile.fairPlayAvg == null ? tr.player.new : profile.fairPlayAvg.toFixed(1).replace('.', ','), tr.profile.fairPlay, colors.gold)}
        {stat(pub ? String(pub.organizedCount) : '–', tr.player.organized)}
        {stat(pub ? String(pub.mvpCount) : '–', tr.player.mvp, colors.gold)}
        {stat(String(crews.length), tr.profile.crews)}
      </View>
      {showOyunda ? <OyundaCard games={profile.games} tags={profile.gamerTags} onEdit={() => router.push('/oyunda')} /> : null}
      {crews.length > 0 ? <View style={{ gap: 10 }}>
        <T v="kicker">{tr.profile.yourCrews}</T>
        {crews.map((c) => (
          <Card key={c.id} onPress={() => router.push('/favorites')} accessibilityLabel={`${c.name}, ${c.meta}`} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}>
            <AngledBox cut="icon" fill={colors.surface2} style={styles.icon}><Icon name={c.recurring ? 'repeat' : 'users'} size={20} color={colors.gold} /></AngledBox>
            <View style={{ gap: 2, flex: 1 }}>
              <T v="bodyBold">{c.name}</T>
              <T v="small">{c.meta}</T>
            </View>
          </Card>
        ))}
      </View> : null}
      <MyPitches />
    </Screen>
  );
}

/** Sahalarım: pitches I own or claimed; add a missing one (claimed for me) or claim a listed one. */
function MyPitches() {
  const router = useRouter();
  const loc = useMyLocation();
  const { data: pitches = [] } = useMyPitches(loc);
  return (
    <View style={{ gap: 10 }}>
      <T v="kicker">{tr.owner.myPitches}</T>
      {pitches.length === 0 ? <T v="small">{tr.owner.intro}</T> : pitches.map((p) => {
        const verified = p.claimStatus === 'verified';
        return (
          <Card key={p.id} onPress={verified ? () => router.push(`/settings/pitch/${p.id}`) : undefined}
            accessibilityLabel={`${p.name}, ${verified ? tr.owner.verified : tr.create.pendingReview}`}
            style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}>
            <AngledBox cut="icon" fill={colors.surface2} style={styles.icon}><Icon name="pin" size={20} color={colors.gold} /></AngledBox>
            <View style={{ flex: 1, gap: 4 }}>
              <T v="bodyBold">{p.name}</T>
              {verified ? <StatusChip label={tr.owner.verified} /> : <StatusChip tone="muted" icon={null} label={tr.create.pendingReview} />}
            </View>
            {verified ? <Icon name="chevron" size={18} color={colors.textMuted} /> : null}
          </Card>
        );
      })}
      {pitches.length ? (
        <ChoiceCard icon="map" gold title={tr.ownerMode.toOwner.title} body={tr.ownerMode.toOwner.body}
          onPress={() => { setAppMode('owner'); router.replace(OWNER_HOME); }} />
      ) : null}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button small icon="plus" label={tr.create.addPitch} onPress={() => router.push('/create/add-pitch?owner=1')} style={{ flex: 1 }} />
        <Button small variant="secondary" label={tr.owner.claimCta} onPress={() => router.push('/settings/claim')} style={{ flex: 1 }} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, columnGap: 6 },
  icon: { width: 44, height: 40, alignItems: 'center', justifyContent: 'center' },
});
