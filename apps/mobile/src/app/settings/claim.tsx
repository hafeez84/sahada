import { useDeferredValue, useState } from 'react';
import { Alert, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, Field, Header, Icon, Screen, SearchInput, StickyBottomBar, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useMyLocation } from '@/lib/location';
import { useClaimPitch, usePitchSearch } from '@/lib/queries';

export default function ClaimPitch() {
  const router = useRouter();
  const loc = useMyLocation();
  // Opened from the create form for a specific pitch: search for it and pre-select it.
  const params = useLocalSearchParams<{ pitchId?: string; name?: string }>();
  const [q, setQ] = useState(params.name ?? '');
  const query = useDeferredValue(q);
  const { data: pitches = [] } = usePitchSearch(loc, { q: query });
  const [picked, setPicked] = useState<string | undefined>(params.pitchId);
  const [note, setNote] = useState('');
  const claim = useClaimPitch();
  const pickedPitch = pitches.find((p) => p.id === picked);

  const submit = () =>
    picked && claim.mutate(
      { pitchId: picked, note },
      {
        onSuccess: () => { Alert.alert(tr.owner.claimSent); router.back(); },
        onError: () => Alert.alert(tr.owner.claimFailed),
      },
    );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={110} style={{ gap: 12 }}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.owner.claimTitle} />
        <T v="muted" style={{ fontSize: 14, lineHeight: 20 }}>{tr.owner.claimIntro}</T>
        <View style={{ flexDirection: 'row' }}>
          <SearchInput label={tr.create.pickSearch} placeholder={tr.create.pickSearch} value={q} onChangeText={setQ} left={<Icon name="search" size={18} color={colors.textMuted} />} />
        </View>
        {pitches.slice(0, 20).map((p) => (
          <Card key={p.id} onPress={() => setPicked(p.id)} accessibilityLabel={p.name} accessibilityState={{ selected: p.id === picked }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, borderColor: p.id === picked ? colors.accent : colors.border, borderWidth: p.id === picked ? 2 : 1 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="bodyBold">{p.name}</T>
              <T v="small">{[p.district || null, p.city].filter(Boolean).join(', ')}</T>
            </View>
            {p.id === picked ? <Icon name="check" size={18} color={colors.accent} /> : null}
          </Card>
        ))}
        {pickedPitch ? (
          <Field sectionLabel label={tr.owner.noteLabel} placeholder={tr.owner.notePlaceholder} value={note} onChangeText={setNote} maxLength={300} />
        ) : null}
      </Screen>
      <StickyBottomBar>
        <Button label={tr.owner.claimSubmit} disabled={!picked} loading={claim.isPending} onPress={submit} />
      </StickyBottomBar>
    </View>
  );
}
