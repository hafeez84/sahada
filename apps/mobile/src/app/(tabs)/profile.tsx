import { useWindowDimensions, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, Icon, IconButton, PlayerCard, Screen, StatusChip, T, Loading } from '@/components';
import { colors, radii, space, sizes } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { inTR, initials, publicName } from '@/lib/format';
import { useMyCrews, useMyPitches, useMyProfile, usePlayerCard, usePublicProfile } from '@/lib/queries';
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
  const stat = (value: string, label: string, star?: boolean) => (
    <View style={{ flex: 1, padding: space.md, borderRadius: radii.md, backgroundColor: colors.surface2, gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <T v="priceLg">{value}</T>
        {star ? <Icon name="star" size={16} color={colors.accent} filled /> : null}
      </View>
      <T v="small" style={{ fontSize: 12 }}>{label}</T>
    </View>
  );

  if (!profile) return <Loading error={isError} onRetry={refetch} />;
  const positionsText = profile.positions
    .map((p) => tr.auth.positions[POSITIONS.indexOf(p as (typeof POSITIONS)[number])])
    .filter(Boolean).join(', ');

  return (
    <Screen bottomSpace={sizes.tabBar} style={{ gap: 18 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.md }}>
        <T v="h1">{tr.profile.title}</T>
        <IconButton icon="settings" label={tr.common.settings} onPress={() => router.push('/settings')} />
      </View>
      {card ? (
        <PlayerCard card={card} name={publicName(profile.firstName, profile.lastName)} initials={initials(profile.firstName, profile.lastName)}
          photoUri={profile.photoPath ? avatarUrl(profile.photoPath) : null} width={Math.min(300, width - 2 * sizes.screenPad)} />
      ) : null}
      {card ? <T v="small" style={{ textAlign: 'center' }}>{card.raters ? tr.card.fromMates(card.raters) : tr.card.start}</T> : null}
      <Card style={{ borderRadius: radii.xl, padding: 18, gap: space.lg }}>
        <View style={{ gap: 3 }}>
          <T v="small" style={{ fontSize: 14 }}>{tr.profile.inCity(positionsText, inTR(profile.city), profile.monthsSinceJoined)}</T>
          {profile.favClub ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Icon name="heart" size={14} color={colors.accent} filled />
              <T v="smallBold">{profile.favClub}</T>
            </View>
          ) : null}
          {profile.verified ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Icon name="shield" size={14} color={colors.success} />
              <T v="smallBold" color={colors.success}>{tr.profile.verified}</T>
            </View>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {stat(String(profile.matchesPlayed), tr.profile.matches)}
          {stat(profile.reliabilityPct == null ? 'Yeni' : `%${profile.reliabilityPct}`, tr.profile.attendance)}
          {stat(profile.fairPlayAvg == null ? 'Yeni' : profile.fairPlayAvg.toFixed(1).replace('.', ','), tr.profile.fairPlay, profile.fairPlayAvg != null)}
        </View>
        {pub ? (
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            {stat(String(pub.organizedCount), tr.player.organized)}
            {stat(String(pub.mvpCount), tr.player.mvp)}
          </View>
        ) : null}
      </Card>
      {crews.length > 0 ? <View style={{ gap: 10 }}>
        <T v="title">{tr.profile.yourCrews}</T>
        {crews.map((c) => (
          <Card key={c.id} onPress={() => router.push('/favorites')} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}>
            <View style={{ width: 40, height: 40, borderRadius: radii.md, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={c.recurring ? 'repeat' : 'users'} size={20} color={colors.accent} />
            </View>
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
      <T v="title">{tr.owner.myPitches}</T>
      {pitches.length === 0 ? <T v="small">{tr.owner.intro}</T> : pitches.map((p) => {
        const verified = p.claimStatus === 'verified';
        return (
          <Card key={p.id} onPress={verified ? () => router.push(`/settings/pitch/${p.id}`) : undefined}
            accessibilityLabel={`${p.name}, ${verified ? tr.owner.verified : tr.create.pendingReview}`}
            style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}>
            <View style={{ width: 40, height: 40, borderRadius: radii.md, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="pin" size={20} color={colors.accent} />
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <T v="bodyBold">{p.name}</T>
              {verified ? <StatusChip label={tr.owner.verified} /> : <StatusChip tone="muted" icon={null} label={tr.create.pendingReview} />}
            </View>
            {verified ? <Icon name="chevron" size={18} color={colors.textMuted} /> : null}
          </Card>
        );
      })}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button small icon="plus" label={tr.create.addPitch} onPress={() => router.push('/create/add-pitch?owner=1')} style={{ flex: 1 }} />
        <Button small variant="secondary" label={tr.owner.claimCta} onPress={() => router.push('/settings/claim')} style={{ flex: 1 }} />
      </View>
    </View>
  );
}
