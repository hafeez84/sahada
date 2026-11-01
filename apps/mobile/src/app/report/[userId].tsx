import { useEffect, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Checkbox, Icon, Input, Radio, Sheet, StickyBottomBar, T } from '@/components';
import { colors, fonts, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { supabase } from '@/lib/supabase';

// Index-aligned with tr.report.reasons.
const REASONS = ['no_show', 'fake_match_fraud', 'asked_money_iban', 'abusive', 'other'] as const;

export default function ReportUser() {
  const router = useRouter();
  // From match chat: matchId + the reported message, quoted into the details.
  const { userId, matchId, quote } = useLocalSearchParams<{ userId: string; matchId?: string; quote?: string }>();
  const [name, setName] = useState('');
  const [reason, setReason] = useState(0);
  const [details, setDetails] = useState(quote ? `“${quote}”` : '');
  const [block, setBlock] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.from('public_profiles').select('first_name, last_initial').eq('id', userId).single()
      .then(({ data }) => data && setName(`${data.first_name} ${data.last_initial}`));
  }, [userId]);

  const submit = async () => {
    setBusy(true);
    const { error } = await supabase.rpc('report_user', { p_reported: userId, p_reason: REASONS[reason], p_details: details, p_match_id: matchId ?? null });
    const blockError = !error && block
      ? (await supabase.from('blocks').upsert({ blocked_id: userId, blocker_id: (await supabase.auth.getUser()).data.user?.id }, { ignoreDuplicates: true })).error
      : null;
    setBusy(false);
    if (error) {
      const code = error.message;
      Alert.alert(code === 'report_limit' ? tr.report.limit : code === 'cannot_report_self' ? tr.report.cannotReportSelf : code === 'profile_required' ? tr.report.profileRequired : tr.report.failed);
      return;
    }
    // The report is in either way; a failed block must not read as a failed report (and invite a duplicate).
    Alert.alert(blockError ? tr.report.blockFailed : tr.report.sent);
    router.back();
  };

  return (
    <Sheet onClose={() => router.back()} label={tr.common.close} top={60}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <Icon name="flag" size={22} color={colors.accent} />
        <T v="titleLg">{tr.report.title(name)}</T>
      </View>
      <T v="small" style={{ fontSize: 14, lineHeight: 20 }}>{tr.report.intro}</T>
      <View style={{ gap: space.sm }}>
        {tr.report.reasons.map((r, i) => (
          <Pressable key={r} accessibilityRole="radio" accessibilityLabel={r} accessibilityState={{ selected: reason === i }} onPress={() => setReason(i)}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 48, paddingHorizontal: 14, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: reason === i ? 2 : 1, borderColor: reason === i ? colors.accent : colors.border }}>
            <Radio selected={reason === i} />
            <T v="bodySemi">{r}</T>
          </Pressable>
        ))}
      </View>
      <T v="small" style={{ fontFamily: fonts.bodySemi }}>{tr.report.details}</T>
      <Input value={details} onChangeText={setDetails} multiline numberOfLines={3} placeholder={tr.report.detailsPlaceholder} placeholderTextColor={colors.textMuted} accessibilityLabel={tr.report.details}
        style={{ minHeight: 80, padding: 12, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, color: colors.text, fontFamily: fonts.body, fontSize: 15, textAlignVertical: 'top' }} />
      <Checkbox checked={block} onChange={setBlock} accessibilityLabel={tr.report.block}><T v="body">{tr.report.block}</T></Checkbox>
      <StickyBottomBar background={colors.sheet} row>
        <Button variant="secondary" label={tr.common.cancel} onPress={() => router.back()} style={{ flex: 1 }} />
        <Button label={tr.report.submit} loading={busy} onPress={submit} style={{ flex: 1 }} />
      </StickyBottomBar>
    </Sheet>
  );
}
