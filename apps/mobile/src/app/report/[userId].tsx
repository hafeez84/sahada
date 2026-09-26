import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Checkbox, Icon, Radio, Sheet, StickyBottomBar, T } from '@/components';
import { colors, fonts, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { publicName } from '@/lib/format';
import { people } from '@/lib/mock';

export default function ReportUser() {
  const router = useRouter();
  const { userId } = useLocalSearchParams<{ userId: string }>();
  const person = Object.values(people).find((p) => p.id === userId) ?? people.kaan;
  const [reason, setReason] = useState(1);
  const [details, setDetails] = useState('');
  const [block, setBlock] = useState(false);
  const name = publicName(person.firstName, person.lastName);

  // Phase 7: report_user(reported_id, match_id, reason, details) + blocks insert
  return (
    <Sheet onClose={() => router.back()} label={tr.common.close} top={60}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="flag" size={22} color={colors.accent} />
        <T v="titleLg">{tr.report.title(name)}</T>
      </View>
      <T v="small" style={{ fontSize: 14, lineHeight: 20 }}>{tr.report.intro}</T>
      <View style={{ gap: space.sm }}>
        {tr.report.reasons.map((r, i) => (
          <Pressable key={r} accessibilityRole="radio" accessibilityState={{ selected: reason === i }} onPress={() => setReason(i)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, paddingHorizontal: 14, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: reason === i ? 2 : 1, borderColor: reason === i ? colors.accent : colors.border }}>
            <Radio selected={reason === i} />
            <T v="bodySemi">{r}</T>
          </Pressable>
        ))}
      </View>
      <T v="small" style={{ fontFamily: fonts.bodySemi }}>{tr.report.details}</T>
      <TextInput value={details} onChangeText={setDetails} multiline numberOfLines={3} placeholder={tr.report.detailsPlaceholder} placeholderTextColor={colors.textMuted} accessibilityLabel={tr.report.details}
        style={{ minHeight: 80, padding: 12, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, color: colors.text, fontFamily: fonts.body, fontSize: 15, textAlignVertical: 'top' }} />
      <Checkbox checked={block} onChange={setBlock} accessibilityLabel={tr.report.block}><T v="body">{tr.report.block}</T></Checkbox>
      <StickyBottomBar background={colors.sheet} row>
        <Button variant="secondary" label={tr.common.cancel} onPress={() => router.back()} style={{ flex: 1 }} />
        <Button label={tr.report.submit} onPress={() => router.back()} style={{ flex: 1 }} />
      </StickyBottomBar>
    </Sheet>
  );
}
