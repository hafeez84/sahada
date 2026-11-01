import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Field, Header, IconButton, Input, Screen, StickyBottomBar, Switch, T, Loading } from '@/components';
import { colors, fonts, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useMyLocation } from '@/lib/location';
import { usePitch, useUpdateOwnedPitch } from '@/lib/queries';
import { toE164 } from '@/lib/supabase';

export default function EditOwnedPitch() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loc = useMyLocation();
  const { data: pitch, isError, refetch } = usePitch(id, loc);
  const update = useUpdateOwnedPitch();
  const [phone, setPhone] = useState('');
  const [count, setCount] = useState(1);
  const [labels, setLabels] = useState<string[]>([]);
  const [indoor, setIndoor] = useState(false);
  const [address, setAddress] = useState('');
  const [error, setError] = useState<string | null>(null);

  // Fill the form once per pitch: a later refetch (e.g. a new position fix) must not overwrite what I typed.
  const seeded = useRef<string | null>(null);
  useEffect(() => {
    if (!pitch || seeded.current === pitch.id) return;
    seeded.current = pitch.id;
    setPhone(pitch.phone ? pitch.phone.replace(/^\+90/, '') : '');
    setCount(pitch.pitchCount);
    setLabels(pitch.fieldLabels?.length ? pitch.fieldLabels : []);
    setIndoor(pitch.indoor);
    setAddress(pitch.address ?? '');
  }, [pitch]);

  if (!pitch) return <Loading error={isError} onRetry={refetch} />;

  // A leading 0 or +90 is the same number; the server wants 10 digits after +90.
  const digits = phone.replace(/\D/g, '').replace(/^(90|0)(?=\d{10}$)/, '');
  // Empty name boxes fall back to "Saha N"; all-empty means "use the default names".
  const named = Array.from({ length: count }, (_, i) => labels[i]?.trim() ?? '');
  const finalLabels = named.every((l) => !l) ? [] : named.map((l, i) => l || tr.create.fieldN(i + 1));
  const phoneOk = digits.length === 0 || digits.length === 10;
  const namesOk = new Set(finalLabels.map((l) => l.toLowerCase())).size === finalLabels.length;
  const valid = phoneOk && namesOk;
  // Why "Kaydet" is off.
  const hint = !namesOk ? tr.owner.errors.invalid_field_labels : !phoneOk && digits.length > 10 ? tr.owner.errors.invalid_phone : null;

  const save = () => {
    setError(null);
    update.mutate(
      { pitchId: pitch.id, phone: digits ? `+${toE164(digits)}` : null, pitchCount: count, fieldLabels: finalLabels, indoor, address },
      { onSuccess: () => router.back(), onError: (e: Error) => setError(tr.owner.errors[e.message as keyof typeof tr.owner.errors] ?? tr.owner.errors.generic) },
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={110} style={{ gap: space.md }}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} title={pitch.name} />
        <Field sectionLabel label={tr.owner.phone} placeholder={tr.auth.phonePlaceholder} value={phone} onChangeText={setPhone} keyboardType="phone-pad" maxLength={17} />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <T v="bodySemi">{tr.owner.fieldCount}</T>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <IconButton icon="minus" label={tr.create.decrease} size={36} onPress={() => setCount((c) => Math.max(1, c - 1))} />
            <T style={{ fontFamily: fonts.display, fontSize: 22, color: colors.text, minWidth: 24, textAlign: 'center' }}>{count}</T>
            <IconButton icon="plus" label={tr.create.increase} size={36} onPress={() => setCount((c) => Math.min(20, c + 1))} />
          </View>
        </View>
        <T v="label">{tr.owner.fieldNames}</T>
        <T v="small">{tr.owner.fieldNamesNote}</T>
        {Array.from({ length: count }, (_, i) => (
          <Input key={i} value={labels[i] ?? ''} maxLength={20} placeholder={tr.create.fieldN(i + 1)} placeholderTextColor={colors.textMuted}
            accessibilityLabel={tr.owner.fieldNameA11y(i + 1)}
            onChangeText={(v) => setLabels((l) => { const n = [...l]; n[i] = v; return n; })}
            style={{ height: 46, paddingHorizontal: 14, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, color: colors.text, fontFamily: fonts.body, fontSize: 16 }} />
        ))}
        <Switch label={tr.explore.indoor} value={indoor} onValueChange={setIndoor} />
        <Field sectionLabel label={tr.owner.address} placeholder={tr.owner.addressPlaceholder} value={address} onChangeText={setAddress} />
        {error ?? hint ? <T v="smallBold" color={colors.danger}>{error ?? hint}</T> : null}
      </Screen>
      <StickyBottomBar>
        <Button label={tr.common.save} disabled={!valid} loading={update.isPending} onPress={save} />
      </StickyBottomBar>
    </View>
  );
}
