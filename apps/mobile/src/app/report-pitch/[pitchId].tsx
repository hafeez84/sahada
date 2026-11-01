import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Icon, Input, Radio, Sheet, StickyBottomBar, T } from '@/components';
import { colors, fonts, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useReportPitch, type PitchReportReason } from '@/lib/queries';

// Index-aligned with tr.reportPitch.reasons.
const REASONS: PitchReportReason[] = ['closed', 'wrong_location', 'wrong_phone', 'not_a_pitch', 'duplicate', 'other'];

export default function ReportPitch() {
  const router = useRouter();
  const { pitchId } = useLocalSearchParams<{ pitchId: string }>();
  const report = useReportPitch();
  const [reason, setReason] = useState(0);
  const [details, setDetails] = useState('');

  const submit = () =>
    report.mutate(
      { pitchId, reason: REASONS[reason], details },
      {
        onSuccess: () => { Alert.alert(tr.reportPitch.sent); router.back(); },
        // report_pitch caps reports per day (0030); anything else is worth another try.
        onError: (e) => Alert.alert(e.message === 'report_limit' ? tr.report.limit : e.message === 'profile_required' ? tr.checkout.errors.profile_required : tr.reportPitch.failed),
      },
    );

  return (
    <Sheet onClose={() => router.back()} label={tr.common.close} top={60}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="flag" size={22} color={colors.accent} />
        <T v="titleLg">{tr.reportPitch.title}</T>
      </View>
      <T v="small" style={{ fontSize: 14, lineHeight: 20 }}>{tr.reportPitch.intro}</T>
      <View style={{ gap: space.sm }}>
        {tr.reportPitch.reasons.map((r, i) => (
          <Pressable key={r} accessibilityRole="radio" accessibilityLabel={r} accessibilityState={{ selected: reason === i }} onPress={() => setReason(i)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, paddingHorizontal: 14, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: reason === i ? 2 : 1, borderColor: reason === i ? colors.accent : colors.border }}>
            <Radio selected={reason === i} />
            <T v="bodySemi">{r}</T>
          </Pressable>
        ))}
      </View>
      <Input value={details} onChangeText={setDetails} multiline maxLength={500} placeholder={tr.reportPitch.detailsPlaceholder} placeholderTextColor={colors.textMuted} accessibilityLabel={tr.reportPitch.details}
        style={{ minHeight: 70, padding: 12, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, color: colors.text, fontFamily: fonts.body, fontSize: 15, textAlignVertical: 'top' }} />
      <StickyBottomBar background={colors.sheet} row>
        <Button variant="secondary" label={tr.common.cancel} onPress={() => router.back()} style={{ flex: 1 }} />
        <Button label={tr.reportPitch.submit} loading={report.isPending} onPress={submit} style={{ flex: 1 }} />
      </StickyBottomBar>
    </Sheet>
  );
}
