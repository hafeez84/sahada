import { useDeferredValue, useState } from 'react';
import { Alert, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { askAnotherPitch, Button, Card, Field, FieldNames, fieldLabelsOf, fieldLabelsValid, Header, Icon, Screen, SearchInput, StickyBottomBar, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useMyLocation } from '@/lib/location';
import { useClaimPitch, usePitchSearch } from '@/lib/queries';

export default function ClaimPitch() {
  const router = useRouter();
  const loc = useMyLocation();
  // Opened from the create form for a specific pitch: search for it and pre-select it.
  // onboarding=1: the sign-up owner step (profile setup → here → card). Back reopens profile setup, where
  // the owner switch can be turned off; going on to the card step needs at least one claim.
  const params = useLocalSearchParams<{ pitchId?: string; name?: string; onboarding?: string }>();
  const onboarding = params.onboarding === '1';
  const [q, setQ] = useState(params.name ?? '');
  const query = useDeferredValue(q);
  const { data: pitches = [] } = usePitchSearch(loc, { q: query });
  const [picked, setPicked] = useState<string | undefined>(params.pitchId);
  const [note, setNote] = useState('');
  const [fields, setFields] = useState(['']);
  const claim = useClaimPitch();
  // Kept once found, so typing a new search doesn't drop the pitch already picked.
  const [pickedPitch, setPickedPitch] = useState<(typeof pitches)[number]>();
  if (picked && pickedPitch?.id !== picked) {
    const found = pitches.find((p) => p.id === picked);
    // Start from the pitch's grounds as we know them, so an untouched claim keeps its count (0054 applies them).
    if (found) { setPickedPitch(found); setFields(found.fieldLabels?.length ? found.fieldLabels : Array.from({ length: Math.max(1, found.pitchCount) }, () => '')); }
  }

  const submit = () =>
    picked && claim.mutate(
      { pitchId: picked, note, fieldLabels: fieldLabelsOf(fields) },
      {
        onSuccess: () => {
          if (!onboarding) { Alert.alert(tr.owner.claimSent); router.back(); return; }
          askAnotherPitch(() => { setPicked(undefined); setQ(''); setNote(''); setFields(['']); }, () => router.replace('/card?next=1'));
        },
        onError: () => Alert.alert(tr.owner.claimFailed),
      },
    );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={110} style={{ gap: 12 }}>
        <Header onBack={() => router.back()} backTo={onboarding ? '/profile-setup?owner=1' : undefined} backLabel={tr.common.back} title={tr.owner.claimTitle} />
        <T v="muted" style={{ fontSize: 14, lineHeight: 20 }}>{tr.owner.claimIntro}</T>
        <SearchInput label={tr.create.pickSearch} placeholder={tr.create.pickSearch} value={q} onChangeText={setQ} left={<Icon name="search" size={18} color={colors.textMuted} />} />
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
        <Button small variant="ghost" icon="plus" label={tr.owner.notListed}
          onPress={() => router.push(`/create/add-pitch?owner=1${onboarding ? '&onboarding=1' : ''}`)} />
        {picked && pickedPitch ? <FieldNames value={fields} onChange={setFields} /> : null}
        {picked && pickedPitch ? (
          <Field sectionLabel label={tr.owner.noteLabel} placeholder={tr.owner.notePlaceholder} value={note} onChangeText={setNote} maxLength={300} />
        ) : null}
      </Screen>
      <StickyBottomBar>
        <Button label={tr.owner.claimSubmit} disabled={!picked || !fieldLabelsValid(fields)} loading={claim.isPending} onPress={submit} />
      </StickyBottomBar>
    </View>
  );
}
