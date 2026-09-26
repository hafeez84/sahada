import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Chip, ChipRow, NoticeBox, Sheet, Stack, StickyBottomBar, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, formatDayTime, formatTRY } from '@/lib/format';
import { findMatch } from '@/lib/mock';

export default function CancelSeat() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const m = findMatch(id);
  const [reason, setReason] = useState<number | null>(null);
  // Phase 4: preview_cancel(participant_id) decides refund eligibility server-side.
  const hoursLeft = (m.startsAt.getTime() - Date.now()) / 3600000;
  const refundable = hoursLeft >= 24;
  const days = Math.max(1, Math.floor(hoursLeft / 24));

  return (
    <Sheet onClose={() => router.back()} label={tr.common.close} top={250} backdropText={tr.myMatches.title}>
      <T v="titleLg" style={{ fontSize: 24, lineHeight: 30 }}>{tr.cancel.title}</T>
      <T v="muted">{m.pitch.name.replace(' Halı Saha', '')} · {formatDayTime(m.startsAt)} · {FORMAT_LABEL[m.format]}</T>
      {refundable ? <NoticeBox icon="refund">{tr.cancel.refundOk(days, formatTRY(m.serviceFeeKurus))}</NoticeBox> : null}
      <T v="small">{tr.cancel.lateNote}</T>
      <Stack gap={space.sm}>
        <T v="label">{tr.cancel.why}</T>
        <ChipRow wrap>{tr.cancel.reasons.map((r, i) => <Chip key={r} label={r} selected={reason === i} onPress={() => setReason(i)} />)}</ChipRow>
      </Stack>
      <StickyBottomBar background={colors.sheet}>
        <Button variant="light" label={tr.cancel.keep} onPress={() => router.back()} />
        <Button variant="outlineAccent" label={tr.cancel.confirm} onPress={() => router.replace('/matches')} />
      </StickyBottomBar>
    </Sheet>
  );
}
