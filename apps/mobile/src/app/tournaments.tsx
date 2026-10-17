import { useRouter } from 'expo-router';
import { CupTile, Header, Loading, Screen, T } from '@/components';
import { space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useTournaments } from '@/lib/queries';

/** "Kupalar": my city's cups, upcoming first (list_tournaments, 0047). */
export default function Tournaments() {
  const router = useRouter();
  const { data: cups, isError, refetch } = useTournaments();
  if (!cups) return <Loading error={isError} onRetry={refetch} />;
  return (
    <Screen backdrop="lines" style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.cup.listTitle} bigTitle />
      {cups.length === 0 ? <T v="muted" style={{ marginTop: space.lg, textAlign: 'center' }}>{tr.cup.empty}</T> : null}
      {cups.map((c) => <CupTile key={c.id} cup={c} onPress={() => router.push(`/tournament/${c.id}`)} />)}
    </Screen>
  );
}
