import { useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMyLocation } from '@/lib/location';
import { useMatchByCode } from '@/lib/queries';

/** Resolves a share link (sahada://m/{code}, sahada.app/m/{code}) to its match. */
export default function ShareLink() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const router = useRouter();
  const loc = useMyLocation();
  const { data, isFetched } = useMatchByCode(code, loc);

  useEffect(() => {
    if (!isFetched) return;
    router.replace(data ? `/match/${data.id}` : '/explore');
  }, [isFetched, data, router]);

  return null;
}
