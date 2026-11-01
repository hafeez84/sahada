import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Chip, ChipRow, Field, Header, Loading, Screen, StickyBottomBar, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { GAMER_ACCOUNTS, GAMES, type Game, type GamerAccount } from '@/lib/profileOptions';
import { useMyProfile, useSaveOyunda } from '@/lib/queries';

/** "Oyunda" (0049): pick the games I play and the account names people can add me by. */
export default function Oyunda() {
  const router = useRouter();
  const { data: profile, isError, refetch } = useMyProfile();
  const save = useSaveOyunda();
  const [games, setGames] = useState<Game[] | null>(null);
  const [tags, setTags] = useState<Partial<Record<GamerAccount, string>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (!profile) return <Loading error={isError} onRetry={refetch} />;

  const picked = games ?? profile.games;
  const names = tags ?? profile.gamerTags;
  const toggle = (g: Game) => setGames(picked.includes(g) ? picked.filter((x) => x !== g) : [...picked, g]);
  const submit = () => {
    setError(null);
    // 23514: a profiles check (0049) refused a name; anything else is the connection or the server.
    save.mutate({ games: picked, tags: names }, { onSuccess: () => router.back(),
      onError: (e) => setError((e as { code?: string }).code === '23514' ? tr.oyunda.saveError : tr.oyunda.saveFailed) });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen backdrop="lines" bottomSpace={110} style={{ gap: 14 }}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.oyunda.title} bigTitle />
        <T v="small">{tr.oyunda.note}</T>
        <T v="kicker" style={{ marginTop: space.sm }}>{tr.oyunda.games}</T>
        <ChipRow wrap>
          {(Object.keys(GAMES) as Game[]).map((g) => <Chip key={g} label={GAMES[g]} selected={picked.includes(g)} onPress={() => toggle(g)} />)}
        </ChipRow>
        <T v="kicker" style={{ marginTop: space.sm }}>{tr.oyunda.accounts}</T>
        {(Object.keys(GAMER_ACCOUNTS) as GamerAccount[]).map((k) => (
          <Field key={k} label={GAMER_ACCOUNTS[k]} value={names[k] ?? ''} maxLength={40} autoCapitalize="none" autoCorrect={false}
            placeholder={k === 'riot' ? tr.oyunda.riotPlaceholder : tr.oyunda.placeholder(GAMER_ACCOUNTS[k])}
            onChangeText={(v) => setTags({ ...names, [k]: v })} />
        ))}
        {error ? <T v="smallBold" color={colors.danger}>{error}</T> : null}
      </Screen>
      <StickyBottomBar>
        <Button label={tr.common.save} loading={save.isPending} onPress={submit} />
      </StickyBottomBar>
    </View>
  );
}
