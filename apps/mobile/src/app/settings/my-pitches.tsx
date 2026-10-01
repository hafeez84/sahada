import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, Header, Icon, Screen, StatusChip, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useMyLocation } from '@/lib/location';
import { useMyPitches } from '@/lib/queries';

export default function MyPitches() {
  const router = useRouter();
  const loc = useMyLocation();
  const { data: pitches = [], isLoading } = useMyPitches(loc);
  return (
    <Screen style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.owner.myPitches} />
      <T v="muted" style={{ fontSize: 14, lineHeight: 20 }}>{tr.owner.intro}</T>
      {!isLoading && pitches.length === 0 ? <T v="muted" style={{ textAlign: 'center', marginTop: space.md }}>{tr.owner.empty}</T> : null}
      {pitches.map((p) => {
        const verified = p.claimStatus === 'verified';
        return (
          <Card key={p.id} onPress={verified ? () => router.push(`/settings/pitch/${p.id}`) : undefined}
            accessibilityLabel={`${p.name}, ${verified ? tr.owner.verified : tr.create.pendingReview}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <View style={{ flex: 1, gap: 4 }}>
              <T v="bodyBold">{p.name}</T>
              <T v="small">{[p.district || null, p.city].filter(Boolean).join(', ')}</T>
              {verified ? <StatusChip label={tr.owner.verified} /> : <StatusChip tone="muted" icon={null} label={tr.create.pendingReview} />}
            </View>
            {verified ? <Icon name="chevron" size={18} color={colors.textMuted} /> : null}
          </Card>
        );
      })}
      <Button variant="secondary" label={tr.owner.claimCta} onPress={() => router.push('/settings/claim')} />
    </Screen>
  );
}
