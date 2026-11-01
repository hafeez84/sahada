import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Chip, ChipRow, NoticeBox, Sheet, showToast, Stack, StickyBottomBar, T, Loading } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, formatDayTime } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { useAuthState } from '@/lib/auth';
import { CANCEL_REASONS, logCancelReason, useCancelSeat, useMatch, usePreviewCancel } from '@/lib/queries';

export default function CancelSeat() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loc = useMyLocation();
  const auth = useAuthState();
  const { data: m, isError, refetch } = useMatch(id, loc);
  const [reason, setReason] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const myId = auth.status === 'ready' || auth.status === 'needsProfile' ? auth.session.user.id : undefined;
  const participantId = m?.participants.find((p) => p.person.id === myId)?.id;
  const { data: preview } = usePreviewCancel(participantId);
  const cancelSeat = useCancelSeat();

  if (!m) return <Loading error={isError} onRetry={refetch} />;

  const confirm = () => {
    // No seat of mine in the match any more (left on another device, or the match was cancelled).
    if (!participantId) { setError(tr.cancel.errors.not_found); return; }
    setError(null);
    cancelSeat.mutate(
      { participantId, matchId: m.id },
      {
        onSuccess: () => {
          if (reason != null) logCancelReason(m.id, CANCEL_REASONS[reason]);
          showToast(tr.cancel.doneToast);
          router.replace('/matches');
        },
        onError: (err: Error) => setError(tr.cancel.errors[err.message as keyof typeof tr.cancel.errors] ?? tr.cancel.failed),
      },
    );
  };

  return (
    <Sheet onClose={() => router.back()} label={tr.common.close} top={250}>
      <T v="titleLg" style={{ fontSize: 24, lineHeight: 30 }}>{tr.cancel.title}</T>
      <T v="muted">{m.pitch.name.replace(' Halı Saha', '')} · {formatDayTime(m.startsAt)} · {FORMAT_LABEL[m.format]}</T>
      {/* Wait for the preview: the default note promises no penalty, which may not hold. */}
      {!preview && !m.canLeaveFree ? null : preview?.countsAsNoShow ? <NoticeBox icon="info" tone="danger">{tr.cancel.strikeNote}</NoticeBox> : (
        <NoticeBox icon="info">{m.canLeaveFree ? tr.cancel.rescheduledNote : preview?.grace ? tr.cancel.graceNote : preview && !preview.refundable ? tr.cancel.lateFreeNote : tr.cancel.freeNote}</NoticeBox>
      )}
      <Stack gap={space.sm}>
        <T v="label">{tr.cancel.why}</T>
        <ChipRow wrap>{tr.cancel.reasons.map((r, i) => <Chip key={r} label={r} selected={reason === i} onPress={() => setReason(i)} />)}</ChipRow>
      </Stack>
      {error ? <T v="smallBold" color={colors.danger}>{error}</T> : null}
      <StickyBottomBar background={colors.sheet}>
        <Button variant="light" label={tr.cancel.keep} onPress={() => router.back()} />
        <Button variant="outlineAccent" label={tr.cancel.confirm} loading={cancelSeat.isPending} onPress={confirm} />
      </StickyBottomBar>
    </Sheet>
  );
}
