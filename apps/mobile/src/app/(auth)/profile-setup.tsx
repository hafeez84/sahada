import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Chip, ChipRow, Field, Header, Icon, Screen, Segmented, Stack, StepIndicator, StickyBottomBar, T } from '@/components';
import { colors, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';

export default function ProfileSetup() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [position, setPosition] = useState(2);
  const [level, setLevel] = useState(1);
  const [gender, setGender] = useState(1);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen pad={sizes.authPad} bottomSpace={110} style={{ gap: space.md }}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} right={<StepIndicator step={2} />} />
        <T v="h1">{tr.auth.profileTitle}</T>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={tr.auth.addPhoto} style={styles.photo}>
            <Icon name="camera" size={26} color={colors.accent} />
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
      </Screen>
      <StickyBottomBar>
        <Button label={tr.common.continue} onPress={() => router.push('/permissions')} />
      </StickyBottomBar>
    </View>
  );
}

const styles = StyleSheet.create({
  photo: { width: 80, height: 80, borderRadius: 40, borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.accent, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  select: { height: 50, paddingHorizontal: 14, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 10 },
});
