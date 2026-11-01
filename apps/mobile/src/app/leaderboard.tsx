import { useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Avatar, Button, Card, Chip, ChipRow, Header, Loading, Screen, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatMonthYear, initials, publicName } from '@/lib/format';
import { avatarSource } from '@/lib/avatars';
import { avatarUrl } from '@/lib/supabase';
import { useLeaderboard } from '@/lib/queries';
import type { LeaderCategory, LeaderRow } from '@/lib/types';

const CATS: LeaderCategory[] = ['matches', 'mvp', 'fairPlay'];

/** "Şehrin enleri": my city's month by check-ins, MVP awards and fair play (city_leaderboard, 0048). */
export default function LeaderboardScreen() {
  const router = useRouter();
  const [offset, setOffset] = useState<0 | -1>(0);
  const [cat, setCat] = useState<LeaderCategory>('matches');
  const { data, isError, refetch } = useLeaderboard(offset);
  if (!data) return <Loading error={isError} onRetry={refetch} />;

  const rows = data.lists[cat];
  const mine = data.mine[cat];
  const value = (r: LeaderRow) => tr.leaderboard.value[cat](r.value);

  return (
    <Screen backdrop="lines" style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.leaderboard.title} bigTitle />
      <T v="kicker" color={colors.gold} style={{ marginTop: -space.sm }}>
        {[data.city, formatMonthYear(data.month)].filter(Boolean).join(' · ')}
      </T>
      <ChipRow>
        <Chip label={tr.leaderboard.thisMonth} selected={offset === 0} onPress={() => setOffset(0)} />
        <Chip label={tr.leaderboard.lastMonth} selected={offset === -1} onPress={() => setOffset(-1)} />
      </ChipRow>
      <ChipRow>
        {CATS.map((c) => <Chip key={c} label={tr.leaderboard.cats[c]} selected={c === cat} onPress={() => setCat(c)} />)}
      </ChipRow>

      {rows.length === 0 ? (
        <View style={{ gap: space.md, marginTop: space.lg, alignItems: 'center' }}>
          <T v="muted" style={{ textAlign: 'center' }}>{tr.leaderboard.empty[cat]}</T>
          {offset === 0 ? <Button small label={tr.leaderboard.findMatch} onPress={() => router.dismissTo('/explore')} /> : null}
        </View>
      ) : null}
      <View style={{ gap: space.sm }}>
        {rows.map((r) => {
          const name = publicName(r.firstName, r.lastName);
          return (
            <Card key={r.id} highlight={r.me} onPress={() => router.push(`/player/${r.id}`)}
              accessibilityLabel={tr.leaderboard.row(r.rank, r.me ? `${name} (${tr.leaderboard.you})` : name, value(r))}
              style={styles.row}>
              <T v="condensed" color={r.rank <= 3 ? colors.gold : colors.textMuted} style={styles.rank}>{r.rank}</T>
              <Face row={r} />
              <T v="bodyBold" style={{ flex: 1 }} numberOfLines={1}>{r.me ? `${name} · ${tr.leaderboard.you}` : name}</T>
              <T v="condensed" color={r.rank === 1 ? colors.gold : colors.text} style={{ fontSize: 20 }}>{value(r)}</T>
            </Card>
          );
        })}
      </View>
      {mine && !rows.some((r) => r.me) ? <T v="smallBold">{tr.leaderboard.yourPlace(mine.rank)}</T> : null}
      {!mine && rows.length > 0 ? <T v="small">{tr.leaderboard.notOn}</T> : null}
      <T v="small" style={{ fontSize: 12 }}>{tr.leaderboard.note}</T>
    </Screen>
  );
}

/** Avatar art, else the photo, else initials: the same order as the cards. */
function Face({ row }: { row: LeaderRow }) {
  const src = avatarSource(row.avatar) ?? (row.photoPath ? { uri: avatarUrl(row.photoPath) } : undefined);
  if (!src) return <Avatar text={initials(row.firstName, row.lastName)} size={40} />;
  return <Image source={src} style={[styles.face, { backgroundColor: colors.surface2 }]} accessibilityIgnoresInvertColors />;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, minHeight: 64 },
  rank: { width: 26, fontSize: 22, textAlign: 'center' },
  face: { width: 40, height: 40, borderRadius: 20 },
});
