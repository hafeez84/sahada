import { useWindowDimensions, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Card, Header, Icon, PlayerCard, Screen, T, Loading } from '@/components';
import { colors, radii, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatMonthYear, initials, inTR, publicName } from '@/lib/format';
import { POSITIONS } from '@/lib/profileOptions';
import { avatarUrl } from '@/lib/supabase';
import { useAuthState } from '@/lib/auth';
import { usePublicProfile } from '@/lib/queries';

/** Another player's profile: card, age, join date and counters (public_profile, 0040). */
export default function PlayerProfile() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { id } = useLocalSearchParams<{ id: string }>();
  const auth = useAuthState();
  const { data: p, isError, refetch } = usePublicProfile(id);

  if (!p) return <Loading error={isError} onRetry={refetch} />;
  const name = publicName(p.firstName, p.lastName);
  const isMe = auth.status === 'ready' && auth.session.user.id === p.id;
  const positionsText = p.positions
    .map((x) => tr.auth.positions[POSITIONS.indexOf(x as (typeof POSITIONS)[number])])
    .filter(Boolean).join(', ');
  const stat = (value: string, label: string) => (
    <View style={{ flex: 1, padding: space.md, borderRadius: radii.md, backgroundColor: colors.surface2, gap: 2 }}>
      <T v="priceLg">{value}</T>
      <T v="small" style={{ fontSize: 12 }}>{label}</T>
    </View>
  );

  return (
    <Screen style={{ gap: 18 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.player.title} />
      {p.card ? (
        <PlayerCard card={p.card} name={name} initials={initials(p.firstName, p.lastName)}
          photoUri={p.photoPath ? avatarUrl(p.photoPath) : null} width={Math.min(300, width - 2 * sizes.screenPad)} />
      ) : null}
      <View style={{ alignItems: 'center', gap: 4 }}>
        <T v="titleLg">{p.age != null ? tr.player.nameAge(name, p.age) : name}</T>
        <T v="small" style={{ textAlign: 'center' }}>{positionsText} · {inTR(p.city)}</T>
        {p.verified ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
            <Icon name="shield" size={14} color={colors.success} />
            <T v="smallBold" color={colors.success}>{tr.profile.verified}</T>
          </View>
        ) : null}
      </View>
      <Card style={{ borderRadius: radii.xl, padding: 18, gap: space.sm }}>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {stat(String(p.matchesPlayed), tr.profile.matches)}
          {stat(String(p.organizedCount), tr.player.organized)}
          {stat(String(p.mvpCount), tr.player.mvp)}
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {stat(p.fairPlayAvg == null ? tr.player.new : p.fairPlayAvg.toFixed(1).replace('.', ','), tr.profile.fairPlay)}
          {stat(formatMonthYear(new Date(p.joinedAt)), tr.player.joined)}
        </View>
      </Card>
      {!isMe ? (
        <T v="small" color={colors.textMuted} style={{ textAlign: 'center', textDecorationLine: 'underline' }} accessibilityRole="button"
          onPress={() => router.push(`/report/${p.id}`)}>{tr.player.report}</T>
      ) : null}
    </Screen>
  );
}
