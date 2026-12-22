import { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Header, Loading, Screen, T } from '@/components';
import { tr } from '@/i18n/tr';
import { useMyLocation } from '@/lib/location';
import { useMatchByCode } from '@/lib/queries';

/** Resolves a share link (sahada://m/{code}, sahada.top/m/{code}) to its match. */
export default function ShareLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();
  const loc = useMyLocation();
  const { data, isError, refetch } = useMatchByCode(code, loc);

  useEffect(() => {
    if (data) router.replace(`/match/${data.id}`);
  }, [data, router]);

  // null: no match has this code (a mistyped or old link). Say so rather than dropping the player on Keşfet.
  if (data !== null) return <Loading error={isError} onRetry={refetch} />;
  return (
    <Screen style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} />
      <T v="h1Sm">{tr.match.notFound}</T>
      <T v="muted">{tr.match.notFoundBody}</T>
      <Button label={tr.match.findOther} onPress={() => router.replace('/explore')} />
    </Screen>
  );
}
