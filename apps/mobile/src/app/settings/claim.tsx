import { useDeferredValue, useEffect, useState } from 'react';
import { Alert, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { askAnotherPitch, Button, Card, ErrorState, Field, FieldNames, fieldLabelsOf, fieldLabelsValid, Header, Icon, Screen, SearchInput, StepIndicator, StickyBottomBar, T } from '@/components';
import { colors, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useMyLocation } from '@/lib/location';
import { useClaimPitch, usePitchSearch } from '@/lib/queries';
import { supabase } from '@/lib/supabase';
import { useQueryClient } from '@tanstack/react-query';

export default function ClaimPitch() {
  const router = useRouter();
  const loc = useMyLocation();
  // Opened from the create form for a specific pitch: search for it and pre-select it.
  // onboarding=1: sign-up step 4 for pitch admins (role → here → permissions → owner mode, 10m). The
  // admin has no profile yet: their name makes one (no card, is_player false) before the search, which needs it.
  const params = useLocalSearchParams<{ pitchId?: string; name?: string; onboarding?: string; city?: string; marketing?: string }>();
  const onboarding = params.onboarding === '1';
  const queryClient = useQueryClient();
  const [hasProfile, setHasProfile] = useState(!onboarding);
  const [fullName, setFullName] = useState('');
  const [savingName, setSavingName] = useState(false);
  useEffect(() => {
    if (!onboarding) return;
    // A player sign-up left before the birth year (no card yet) becomes an admin's profile, or it would
    // never count as finished; "Oynamaya geç!" completes it later.
    supabase.auth.getSession().then(({ data: { session } }) => session && supabase.from('profiles').select('id, birth_year, is_player').eq('id', session.user.id).maybeSingle()
      .then(async ({ data }) => {
        if (!data) return;
        if (data.birth_year == null && data.is_player) await supabase.from('profiles').update({ is_player: false }).eq('id', data.id);
        setHasProfile(true);
      }));
  }, [onboarding]);
  const [firstName, ...rest] = fullName.trim().split(/\s+/);
  const nameValid = !!firstName && rest.length > 0;
  const saveName = async () => {
    setSavingName(true);
    const { data: { session } } = await supabase.auth.getSession();
    const consent = params.marketing === '1';
    const { error } = await supabase.from('profiles').insert({
      id: session!.user.id, first_name: firstName, last_name: rest.join(' '), city: params.city ?? 'İstanbul', is_player: false,
      kvkk_accepted_at: new Date().toISOString(), marketing_consent: consent, marketing_consent_at: consent ? new Date().toISOString() : null,
    });
    setSavingName(false);
    if (error) Alert.alert(tr.auth.profileSaveFailed);
    else { setHasProfile(true); queryClient.invalidateQueries(); }
  };
  const [q, setQ] = useState(params.name ?? '');
  const query = useDeferredValue(q);
  const { data: pitches = [], isSuccess, isPlaceholderData, isError: searchError, refetch: refetchSearch } = usePitchSearch(loc, { q: query });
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
          askAnotherPitch(() => { setPicked(undefined); setQ(''); setNote(''); setFields(['']); }, () => router.replace('/permissions?next=owner'));
        },
        onError: (e) => Alert.alert((tr.owner.errors as Record<string, string>)[e.message] ?? tr.owner.claimFailed),
      },
    );

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen pad={onboarding ? sizes.authPad : undefined} bottomSpace={110} style={{ gap: 12 }}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} title={onboarding ? undefined : tr.owner.claimTitle}
          right={onboarding ? <StepIndicator step={4} total={4} /> : undefined} />
        {onboarding ? <T v="h1">{tr.owner.signupTitle}</T> : null}
        <T v="muted" style={{ fontSize: 14, lineHeight: 20 }}>{onboarding ? tr.owner.signupIntro : tr.owner.claimIntro}</T>
        {hasProfile ? null : (
          <>
            <Field sectionLabel label={tr.auth.fullName} value={fullName} onChangeText={setFullName} placeholder={tr.auth.fullNamePlaceholder}
              autoComplete="name" textContentType="name" />
            <Button label={tr.common.continue} disabled={!nameValid} loading={savingName} onPress={saveName} />
          </>
        )}
        {hasProfile ? (<>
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
        {searchError ? <ErrorState onRetry={refetchSearch} />
          : isSuccess && !isPlaceholderData && query.trim() && pitches.length === 0 ? <T v="muted">{tr.ownerMode.claimEmpty}</T> : null}
        <Button small variant="ghost" icon="plus" label={tr.owner.notListed}
          onPress={() => router.push(`/create/add-pitch?owner=1${onboarding ? '&onboarding=1' : ''}`)} />
        {picked && pickedPitch ? <FieldNames value={fields} onChange={setFields} /> : null}
        {picked && pickedPitch ? (
          <Field sectionLabel label={tr.owner.noteLabel} placeholder={tr.owner.notePlaceholder} value={note} onChangeText={setNote} maxLength={300} />
        ) : null}
        {onboarding ? <T v="small">{tr.owner.signupApprover}</T> : null}
        </>) : null}
      </Screen>
      {hasProfile ? <StickyBottomBar>
        <Button label={onboarding ? tr.owner.signupSubmit : tr.owner.claimSubmit} disabled={!picked || !fieldLabelsValid(fields)} loading={claim.isPending} onPress={submit} />
      </StickyBottomBar> : null}
    </View>
  );
}
