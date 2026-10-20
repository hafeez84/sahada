import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Button, Chip, ChipRow, Field, FutMini, Header, Icon, IconButton, Screen, Segmented, Sheet, Stack, StepIndicator, StickyBottomBar, T } from '@/components';
import { colors, sizes, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { avatarUrl, supabase } from '@/lib/supabase';
import { useQueryClient } from '@tanstack/react-query';
import { CITIES, foldTR, provinceFrom } from '@/lib/cities';
import { GENDERS, LEVELS, POSITIONS } from '@/lib/profileOptions';
import { AVATARS, AVATAR_KEYS, type AvatarKey } from '@/lib/avatars';

// 18+ (SPEC §3); the server checks the same range (0052 check_birth_year).
const THIS_YEAR = new Date().getFullYear();
const BIRTH_YEARS = Array.from({ length: 55 }, (_, i) => THIS_YEAR - 18 - i);
// Starting overall per level, as player_card() starts it (0033): the preview shows the real first card.
const START_OVR = [55, 70, 82];

export default function ProfileSetup() {
  const router = useRouter();
  // owner=1: back from the sign-up owner step; the profile exists, the switch can still be turned off.
  const { marketing, edit, owner: ownerBack } = useLocalSearchParams<{ marketing?: string; edit?: string; owner?: string }>();
  const backFromOwner = ownerBack === '1';
  // Settings → "Profili düzenle" reuses this screen to update the existing row.
  const editing = edit === '1';
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  // Indices into POSITIONS, in the order picked; the first is the primary (shown on the card).
  const [positions, setPositions] = useState<number[]>([2]);
  const [level, setLevel] = useState(1);
  const [gender, setGender] = useState(1);
  const [photo, setPhoto] = useState<string | null>(null);
  const [photoB64, setPhotoB64] = useState<string | null>(null);
  const [avatar, setAvatar] = useState<AvatarKey | null>(null);
  const [city, setCity] = useState('İstanbul');
  const cityTouched = useRef(false);
  const [cityOpen, setCityOpen] = useState(false);
  const [citySearch, setCitySearch] = useState('');
  const [birthYear, setBirthYear] = useState<number | null>(null);
  const [yearOpen, setYearOpen] = useState(false);
  // A profile from before birth years were asked (0039) lands here once; it is updated, not inserted.
  const [existing, setExisting] = useState(false);
  // "Halı saha işletmecisiyim": a new profile goes on to claim its pitch(es) before the card step (10i).
  const [owner, setOwner] = useState(backFromOwner);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => session && supabase.from('profiles')
      .select('first_name, last_name, city, positions, level, gender, photo_path, birth_year, avatar').eq('id', session.user.id).maybeSingle()
      .then(({ data }) => {
      if (!data) return;
      setExisting(true);
      setBirthYear(data.birth_year);
      if (data.photo_path) setPhoto(avatarUrl(data.photo_path));
      setAvatar(data.avatar);
      cityTouched.current = true;
      setName(`${data.first_name} ${data.last_name}`);
      setCity(data.city);
      const picked = (data.positions as string[]).map((p) => POSITIONS.indexOf(p as (typeof POSITIONS)[number])).filter((i) => i >= 0);
      if (picked.length) setPositions(picked);
      setLevel(Math.max(0, LEVELS.indexOf(data.level)));
      setGender(Math.max(0, GENDERS.indexOf(data.gender)));
    }));
  }, []);

  // Prefill from GPS; İstanbul stays if permission is denied or the place isn't a known province.
  useEffect(() => {
    if (editing) return;
    let active = true;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') return;
      const pos = (await Location.getLastKnownPositionAsync()) ?? (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Low }));
      const [place] = await Location.reverseGeocodeAsync(pos.coords);
      const found = place && provinceFrom(place.region, place.subregion, place.city);
      if (active && found && !cityTouched.current) setCity(found);
    })().catch(() => {});
    return () => { active = false; };
  }, [editing]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // "Mert Kaya" -> first "Mert", last "Kaya"; everything after the first space is the surname.
  const [firstName, ...rest] = name.trim().split(/\s+/);
  const lastName = rest.join(' ');
  const valid = !!firstName && !!lastName && positions.length > 0 && birthYear != null;
  const togglePosition = (i: number) => setPositions((cur) => (cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i]));
  const positionValues = positions.map((i) => POSITIONS[i]);

  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.5, base64: true });
    if (!res.canceled) { setPhoto(res.assets[0].uri); setPhotoB64(res.assets[0].base64 ?? null); }
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    const { data: auth } = await supabase.auth.getUser();
    const userId = auth.user?.id;
    if (!userId) { setBusy(false); setError(tr.auth.profileSaveFailed); return; }

    // Uploaded under the uid folder the avatars policy requires.
    // Uploaded under the uid folder the avatars policy requires. A fresh name per upload so the
    // public URL changes and no cache keeps showing the old photo. Bytes come from the picker's
    // base64 (fetch(fileUri).arrayBuffer() is unreliable on React Native).
    let photoPath: string | null = null;
    if (photoB64) {
      const path = `${userId}/avatar-${Date.now()}.jpg`;
      const bytes = Uint8Array.from(atob(photoB64), (c) => c.charCodeAt(0));
      const up = await supabase.storage.from('avatars').upload(path, bytes, { contentType: 'image/jpeg', upsert: true });
      if (up.error) { setBusy(false); setError(tr.auth.photoUploadFailed); return; }
      photoPath = path;
    }

    if (editing || existing) {
      const fields = { first_name: firstName, last_name: lastName, city, positions: positionValues, level: LEVELS[level], gender: GENDERS[gender], birth_year: birthYear, avatar };
      const { error: updError } = await supabase.from('profiles').update(photoPath ? { ...fields, photo_path: photoPath } : fields).eq('id', userId);
      setBusy(false);
      if (updError) { setError(tr.auth.profileSaveFailed); return; }
      queryClient.invalidateQueries();
      if (editing) router.back();
      else if (backFromOwner) router.replace(owner ? '/settings/claim?onboarding=1' : '/card?next=1');
      else router.replace('/explore');
      return;
    }

    const { error: saveError } = await supabase.from('profiles').insert({
      id: userId,
      first_name: firstName,
      last_name: lastName,
      city,
      positions: positionValues,
      level: LEVELS[level],
      gender: GENDERS[gender],
      birth_year: birthYear,
      photo_path: photoPath,
      avatar,
      kvkk_accepted_at: new Date().toISOString(),
      marketing_consent: marketing === '1',
      marketing_consent_at: marketing === '1' ? new Date().toISOString() : null,
    });
    setBusy(false);
    if (saveError) { setError(tr.auth.profileSaveFailed); return; }
    // Next: owners claim their pitch first; then tune the card the level just gave (then permissions).
    router.replace(owner ? '/settings/claim?onboarding=1' : '/card?next=1');
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen pad={sizes.authPad} bottomSpace={110} style={{ gap: space.md }}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} right={editing ? undefined : <StepIndicator step={2} />} />
        <T v="h1">{editing ? tr.settings.editProfile : tr.auth.profileTitle}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
          {/* Live preview of the card this profile starts with. */}
          <View style={{ width: 124 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <FutMini scale={1.45} overall={START_OVR[level]} pos={tr.card.positions[POSITIONS[positions[0] ?? 0]]}
              initials={name.trim().split(/\s+/).slice(0, 2).map((w) => w[0] ?? '').join('').toLocaleUpperCase('tr') || '?'}
              name={name.trim().split(/\s+/)[0] || tr.auth.newPlayer} age={birthYear ? THIS_YEAR - birthYear : null} avatar={avatar} />
          </View>
          <View style={{ flex: 1, gap: space.sm, alignItems: 'flex-start' }}>
            <Pressable accessibilityRole="button" accessibilityLabel={tr.auth.addPhoto} onPress={pickPhoto} style={styles.photo}>
              {photo ? <Image source={{ uri: photo }} style={styles.photoImage} /> : <Icon name="camera" size={26} color={colors.accent} />}
            </Pressable>
            <T v="small" style={{ fontSize: 13, lineHeight: 18 }}>{tr.auth.photoNote}</T>
          </View>
        </View>
        <Stack gap={6}>
          <T v="label">{tr.avatars.title}</T>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {[null, ...AVATAR_KEYS].map((k) => {
              const on = avatar === k;
              return (
                <Pressable key={k ?? 'none'} accessibilityRole="button" accessibilityLabel={k ? tr.avatars.labels[k] : tr.avatars.none} accessibilityState={{ selected: on }}
                  onPress={() => setAvatar(k)} style={[styles.avatar, on && { borderColor: colors.accent, borderWidth: 2.5 }]}>
                  {k ? <Image source={AVATARS[k]} style={{ width: '100%', height: '100%' }} /> : <T v="label" style={{ fontSize: 11 }}>{tr.avatars.noneShort}</T>}
                </Pressable>
              );
            })}
          </View>
          <T v="small">{avatar ? tr.avatars.labels[avatar] : tr.avatars.note}</T>
        </Stack>
        <Field sectionLabel label={tr.auth.fullName} value={name} onChangeText={setName} placeholder={tr.auth.fullNamePlaceholder} autoComplete="name" textContentType="name" note={tr.auth.fullNameNote} />
        <Stack gap={6}>
          <T v="label">{tr.auth.birthYear}</T>
          <Pressable accessibilityRole="button" accessibilityLabel={`${tr.auth.birthYear}: ${birthYear ?? tr.auth.birthYearPick}`} onPress={() => setYearOpen(true)} style={styles.select}>
            <Icon name="calendar" size={18} color={colors.accent} />
            <T v="bodySemi" style={{ flex: 1, fontSize: 16 }} color={birthYear ? colors.text : colors.textMuted}>{birthYear ?? tr.auth.birthYearPick}</T>
            <Icon name="chevron" size={16} color={colors.textMuted} />
          </Pressable>
          <T v="small">{tr.auth.birthYearNote}</T>
        </Stack>
        <Stack gap={6}>
          <T v="label">{tr.auth.city}</T>
          <Pressable accessibilityRole="button" accessibilityLabel={`${tr.auth.city}: ${city}`} onPress={() => setCityOpen(true)} style={styles.select}>
            <Icon name="pin" size={18} color={colors.accent} />
            <T v="bodySemi" style={{ flex: 1, fontSize: 16 }}>{city}</T>
            <Icon name="chevron" size={16} color={colors.textMuted} />
          </Pressable>
        </Stack>
        <Stack gap={6}>
          <T v="label">{tr.auth.position}</T>
          <T v="small">{tr.auth.positionsHint}</T>
          <ChipRow wrap>{tr.auth.positions.map((p, i) => <Chip key={p} label={p} selected={positions.includes(i)} onPress={() => togglePosition(i)} />)}</ChipRow>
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
        {editing || (existing && !backFromOwner) ? null : (
          <Stack gap={6}>
            <T v="label">{tr.owner.signupQuestion}</T>
            <Segmented items={tr.owner.signupChoices} value={owner ? 1 : 0} onChange={(i) => setOwner(i === 1)} />
            {owner ? <T v="small">{tr.owner.signupNote}</T> : null}
          </Stack>
        )}
        {error ? <T v="smallBold" color={colors.danger}>{error}</T> : null}
      </Screen>
      <StickyBottomBar>
        <Button label={editing ? tr.common.save : tr.common.continue} disabled={!valid} loading={busy} onPress={save} />
      </StickyBottomBar>
      {yearOpen ? (
        <Sheet onClose={() => setYearOpen(false)} label={tr.common.close} top={160}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T v="titleLg">{tr.auth.birthYear}</T>
            <IconButton icon="x" label={tr.common.close} onPress={() => setYearOpen(false)} />
          </View>
          <ScrollView style={{ flex: 1 }}>
            <ChipRow wrap>
              {BIRTH_YEARS.map((y) => <Chip key={y} label={String(y)} selected={y === birthYear} onPress={() => { setBirthYear(y); setYearOpen(false); }} />)}
            </ChipRow>
          </ScrollView>
        </Sheet>
      ) : null}
      {cityOpen ? (
        <Sheet onClose={() => setCityOpen(false)} label={tr.common.close} top={80}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T v="titleLg">{tr.auth.city}</T>
            <IconButton icon="x" label={tr.common.close} onPress={() => setCityOpen(false)} />
          </View>
          <Field label={tr.auth.citySearch} value={citySearch} onChangeText={setCitySearch} placeholder={tr.auth.citySearch} autoCorrect={false} />
          <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled">
            {CITIES.filter((c) => foldTR(c).includes(foldTR(citySearch))).map((c) => (
              <Pressable
                key={c}
                accessibilityRole="button"
                accessibilityState={{ selected: c === city }}
                onPress={() => { setCity(c); cityTouched.current = true; setCityOpen(false); setCitySearch(''); }}
                style={styles.cityRow}
              >
                <T v="bodySemi" style={{ flex: 1 }} color={c === city ? colors.accent : colors.text}>{c}</T>
                {c === city ? <Icon name="check" size={18} color={colors.accent} /> : null}
              </Pressable>
            ))}
          </ScrollView>
        </Sheet>
      ) : null}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  photoImage: { width: 80, height: 80, borderRadius: 40 },
  avatar: { width: 56, height: 56, borderRadius: 28, overflow: 'hidden', borderWidth: 1, borderColor: colors.line, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  photo: { width: 80, height: 80, borderRadius: 40, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.accent, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  cityRow: { minHeight: 48, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: colors.divider },
  select: { height: 50, paddingHorizontal: 14, backgroundColor: colors.panel, borderWidth: 1, borderColor: colors.line, flexDirection: 'row', alignItems: 'center', gap: 10 },
}));
