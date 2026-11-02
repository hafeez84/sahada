import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Header, Icon, OyundaCard, PlayerCard, Screen, StatTile, T, Loading } from '@/components';
import { colors, sizes } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatMonthYear, initials, inTR, publicName } from '@/lib/format';
import { POSITIONS } from '@/lib/profileOptions';
import { avatarUrl } from '@/lib/supabase';
import { useAuthState } from '@/lib/auth';
import { useAppFlag, usePublicProfile } from '@/lib/queries';

/** Another player's profile: card, age, join date and counters (public_profile, 0040). */
export default function PlayerProfile() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const auth = useAuthState();
  const { data: p, error, isError, isPending, refetch } = usePublicProfile(id);
  const showOyunda = useAppFlag('oyunda', true);

  // A deleted account comes back as null and a block as 'blocked': retrying won't help, offer a way back.
  if (!isPending && (p === null || error?.message === 'blocked')) {
    return (
      <Screen backdrop="lines" style={{ gap: 14 }}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.player.title} />
        <T v="muted" style={{ textAlign: 'center' }}>{tr.player.unavailable}</T>
      </Screen>
    );
  }
  if (!p) return <Loading error={isError} onRetry={refetch} />;
  const name = publicName(p.firstName, p.lastName);
  const isMe = auth.status === 'ready' && auth.session.user.id === p.id;
  const positionsText = p.positions
    .map((x) => tr.auth.positions[POSITIONS.indexOf(x as (typeof POSITIONS)[number])])
    .filter(Boolean).join(', ');
  return (
    <Screen backdrop="lines" style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.player.title} />
      {p.card ? (
        <PlayerCard card={p.card} name={name} initials={initials(p.firstName, p.lastName)}
          photoUri={p.photoPath ? avatarUrl(p.photoPath) : null} avatar={p.avatar} width={Math.min(240, width - 2 * sizes.screenPad)} />
      ) : null}
      <View style={{ alignItems: 'center', gap: 4 }}>
        <T v="h1Sm">{p.age != null ? tr.player.nameAge(name, p.age) : name}</T>
        <T v="kicker" color={colors.text} style={{ fontSize: 15, letterSpacing: 1, textAlign: 'center' }}>{[positionsText, inTR(p.city)].filter(Boolean).join(' · ')}</T>
        {p.verified ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Icon name="shield" size={14} color={colors.success} />
            <T v="smallBold" color={colors.success}>{tr.profile.verified}</T>
          </View>
        ) : null}
      </View>
      <View style={styles.grid}>
        <StatTile value={String(p.matchesPlayed)} label={tr.profile.matches} />
        <StatTile value={String(p.organizedCount)} label={tr.player.organized} />
        <StatTile value={String(p.mvpCount)} label={tr.player.mvp} color={colors.gold} />
        <StatTile value={p.fairPlayAvg == null ? tr.player.new : p.fairPlayAvg.toFixed(1).replace('.', ',')} label={tr.profile.fairPlay} color={colors.gold} />
        <StatTile value={formatMonthYear(new Date(p.joinedAt))} label={tr.player.joined} />
      </View>
      {showOyunda ? <OyundaCard games={p.games ?? []} tags={p.gamerTags ?? {}} /> : null}
      {!isMe ? (
        <T v="small" color={colors.textMuted} style={{ textAlign: 'center', textDecorationLine: 'underline' }} accessibilityRole="button"
          onPress={() => router.push(`/report/${p.id}`)}>{tr.player.report}</T>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 6, columnGap: 6 },
});
