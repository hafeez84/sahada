import { useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Button, Chip, ChipRow, Field, Header, Icon, Screen, Segmented, Stack, StepIndicator, StickyBottomBar, T } from '@/components';
import { colors, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { supabase } from '@/lib/supabase';

// Index order matches tr.auth.positions / levels / genders, which follow the designs.
const POSITIONS = ['goalkeeper', 'defender', 'midfielder', 'forward'] as const;
const LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
const GENDERS = ['female', 'male', 'undisclosed'] as const;

export default function ProfileSetup() {
  const router = useRouter();
  const { marketing } = useLocalSearchParams<{ marketing?: string }>();
  const [name, setName] = useState('');
  const [position, setPosition] = useState(2);
  const [level, setLevel] = useState(1);
  const [gender, setGender] = useState(1);
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // "Mert Kaya" -> first "Mert", last "Kaya"; everything after the first space is the surname.
  const [firstName, ...rest] = name.trim().split(/\s+/);
  const lastName = rest.join(' ');
  const valid = !!firstName && !!lastName;

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.7 });
    if (!res.canceled) setPhoto(res.assets[0].uri);
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    const { data: auth } = await supabase.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) { setBusy(false); setError(tr.auth.profileSaveFailed); return; }

    // Uploaded under the uid folder the avatars policy requires.
    let photoPath: string | null = null;
    if (photo) {
      const path = `${userId}/avatar.jpg`;
      const body = await (await fetch(photo)).arrayBuffer();
      const up = await supabase.storage.from('avatars').upload(path, body, { contentType: 'image/jpeg', upsert: true });
      if (!up.error) photoPath = path;
    }

    const { error: saveError } = await supabase.from('profiles').insert({
      id: userId,
      first_name: firstName,
      last_name: lastName,
      city: 'Malatya',
      position: POSITIONS[position],
      level: LEVELS[level],
      gender: GENDERS[gender],
      photo_path: photoPath,
      kvkk_accepted_at: new Date().toISOString(),
      marketing_consent: marketing === '1',
      marketing_consent_at: marketing === '1' ? new Date().toISOString() : null,
    });
    setBusy(false);
    if (saveError) { setError(tr.auth.profileSaveFailed); return; }
    router.replace('/permissions');
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen pad={sizes.authPad} bottomSpace={110} style={{ gap: space.md }}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} right={<StepIndicator step={2} />} />
        <T v="h1">{tr.auth.profileTitle}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={tr.auth.addPhoto} onPress={pickPhoto} style={styles.photo}>
            {photo ? <Image source={{ uri: photo }} style={styles.photoImage} /> : <Icon name="camera" size={26} color={colors.accent} />}
          </Pressable>
          <T v="small" style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>{tr.auth.photoNote}</T>
        </View>
        <Field sectionLabel label={tr.auth.fullName} value={name} onChangeText={setName} placeholder={tr.auth.fullNamePlaceholder} autoComplete="name" textContentType="name" note={tr.auth.fullNameNote} />
        <Stack gap={6}>
          <T v="label">{tr.auth.city}</T>
          <Pressable accessibilityRole="button" accessibilityLabel={`${tr.auth.city}: Malatya`} style={styles.select}>
            <Icon name="pin" size={18} color={colors.accent} />
            <T v="bodySemi" style={{ flex: 1, fontSize: 16 }}>Malatya</T>
            <Icon name="chevron" size={16} color={colors.textMuted} />
          </Pressable>
        </Stack>
        <Stack gap={6}>
          <T v="label">{tr.auth.position}</T>
          <ChipRow wrap>{tr.auth.positions.map((p, i) => <Chip key={p} label={p} selected={i === position} onPress={() => setPosition(i)} />)}</ChipRow>
        </Stack>
        <Stack gap={6}>
          <T v="label">{tr.auth.level}</T>
          <Segmented items={tr.auth.levels} value={level} onChange={setLevel} />
        </Stack>
        <Stack gap={6}>
          <T v="label">{tr.auth.gender}</T>
          <ChipRow wrap>{tr.auth.genders.map((g, i) => <Chip key={g} label={g} selected={i === gender} onPress={() => setGender(i)} />)}</ChipRow>
          <T v="small">{tr.auth.genderNote}</T>
        </Stack>
        {error ? <T v="smallBold" color={colors.accent}>{error}</T> : null}
      </Screen>
      <StickyBottomBar>
        <Button label={tr.common.continue} disabled={!valid} loading={busy} onPress={save} />
      </StickyBottomBar>
    </View>
  );
}

const styles = StyleSheet.create({
  photoImage: { width: 80, height: 80, borderRadius: 40 },
  photo: { width: 80, height: 80, borderRadius: 40, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.accent, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  select: { height: 50, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 10 },
});
