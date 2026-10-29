import { useState } from 'react';
import { Pressable, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, Header, IconButton, Loading, PlayerCard, Screen, StickyBottomBar, T } from '@/components';
import { colors, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { initials, publicName } from '@/lib/format';
import { useAuthState } from '@/lib/auth';
import { avatarUrl } from '@/lib/supabase';
import { CARD_ATTRS, useMyProfile, usePlayerCard, useSaveCardAdjust, type CardAttr } from '@/lib/queries';

const MAX = 10;

/**
 * "Kartını ayarla": move points between the six attributes (each -10..10, summing to 0, checked by
 * the profiles row too). The step right after profile setup (?next=1, then permissions) and from Kartım.
 */
export default function CardAdjust() {
  const router = useRouter();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const auth = useAuthState();
  const userId = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.id : undefined;
  const { data: profile, isError, refetch } = useMyProfile();
  const { data: card, isError: cardError, refetch: refetchCard } = usePlayerCard(userId);
  const save = useSaveCardAdjust();
  const [picked, setPicked] = useState<Partial<Record<CardAttr, number>> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { width } = useWindowDimensions();

  if (!profile || !card) return <Loading error={isError || cardError} onRetry={() => Promise.all([refetch(), refetchCard()])} />;
  const saved = profile.cardAdjust;
  const adj = picked ?? saved;
  const val = (a: CardAttr) => adj[a] ?? 0;
  const left = -CARD_ATTRS.reduce((sum, a) => sum + val(a), 0);
  // Preview from the card the server drew with the saved adjustment (exact before any teammate rates).
  const attrs = Object.fromEntries(CARD_ATTRS.map((a) => [a, Math.max(30, Math.min(99, card.attrs[a] + val(a) - (saved[a] ?? 0)))])) as Record<CardAttr, number>;
  const preview = { ...card, attrs, overall: Math.round(CARD_ATTRS.reduce((s, a) => s + attrs[a], 0) / CARD_ATTRS.length) };
  const step = (a: CardAttr, d: number) => setPicked({ ...adj, [a]: val(a) + d });
  const finish = () => (next ? router.replace('/permissions') : router.back());
  const submit = () => {
    setError(null);
    save.mutate(Object.fromEntries(CARD_ATTRS.filter((a) => val(a) !== 0).map((a) => [a, val(a)])), {
      onSuccess: finish,
      onError: () => setError(tr.card.saveFailed),
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen backdrop="lines" bottomSpace={next ? 150 : 110} style={{ gap: 14 }}>
        {next ? <View style={{ height: space.md }} /> : <Header onBack={() => router.back()} backLabel={tr.common.back} />}
        <T v="h1">{tr.card.adjustTitle}</T>
        <T v="small">{tr.card.adjustBody}</T>
        <PlayerCard card={preview} name={publicName(profile.firstName, profile.lastName)} initials={initials(profile.firstName, profile.lastName)}
          photoUri={profile.photoPath ? avatarUrl(profile.photoPath) : null} avatar={profile.avatar} width={Math.min(240, width - 2 * sizes.screenPad)} />
        <T v="smallBold" color={left === 0 ? colors.success : colors.accent} style={{ textAlign: 'center' }} accessibilityLiveRegion="polite">
          {tr.card.pointsLeft(left)}
        </T>
        <Card style={{ gap: space.sm }}>
          {CARD_ATTRS.map((a) => {
            const name = tr.card.attrNames[a];
            const d = val(a);
            return (
              <View key={a} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                <T v="bodySemi" style={{ flex: 1 }}>{name}</T>
                <IconButton icon="minus" label={tr.card.lower(name)} disabled={d <= -MAX} onPress={() => step(a, -1)} />
                <View style={{ width: 64, alignItems: 'center' }} accessible accessibilityLabel={`${name} ${attrs[a]}`}>
                  <T v="condensed" style={{ fontSize: 22, lineHeight: 24 }}>{attrs[a]}</T>
                  <T v="small" color={d > 0 ? colors.success : d < 0 ? colors.danger : colors.textMuted} style={{ fontSize: 12 }}>{d > 0 ? `+${d}` : String(d)}</T>
                </View>
                <IconButton icon="plus" label={tr.card.raise(name)} disabled={d >= MAX} onPress={() => step(a, 1)} />
              </View>
            );
          })}
        </Card>
        {error ? <T v="smallBold" color={colors.danger}>{error}</T> : null}
      </Screen>
      <StickyBottomBar>
        <Button label={tr.card.save} disabled={left !== 0} loading={save.isPending} onPress={submit} />
        {next ? (
          <Pressable accessibilityRole="button" accessibilityLabel={tr.card.skip} hitSlop={12} onPress={finish}>
            <T v="bodySemi" color={colors.textMuted} style={{ textAlign: 'center', fontSize: 14 }}>{tr.card.skip}</T>
          </Pressable>
        ) : null}
      </StickyBottomBar>
    </View>
  );
}
