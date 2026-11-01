import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Alert, Linking, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, Chip, ChipRow, Header, IconButton, NoticeBox, OwnerPendingBanner, Screen, Sheet, StatusChip, StickyBottomBar, T, Loading } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, formatLongDateTime, formatPhone, formatTRY } from '@/lib/format';
import { ownerError, setOwnerFlash, useOwnerAction, useOwnerMatch } from '@/lib/owner';
import { useOrganizerCancelMatch } from '@/lib/queries';

const CHECKIN_OPEN_MS = 30 * 60e3; // app_config.checkin_open_minutes_before

/** Owner mode: one match at my pitch. The organizer to call (booked hours), the players with
 *  "Geldi", cancelling a booked hour with a reason, and cancelling a match the pitch hosts (10n; any co-owner). */
export default function OwnerMatchScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: m, isError, refetch } = useOwnerMatch(id);
  const action = useOwnerAction();
  const cancelHosted = useOrganizerCancelMatch();
  const queryClient = useQueryClient();
  const [cancelling, setCancelling] = useState(false);
  const [reason, setReason] = useState<'unavailable' | 'double_booked' | null>(null);

  if (!m) return <Loading error={isError} onRetry={refetch} />;
  const now = Date.now();
  const canMark = m.status === 'confirmed' && now >= m.startsAt.getTime() - CHECKIN_OPEN_MS && now <= m.endsAt.getTime();
  const canCancel = m.bookedHour && ['open', 'booking', 'confirmed'].includes(m.status) && m.startsAt.getTime() > now;
  const draft = m.status === 'draft';
  // Any owner of the pitch (organizer_cancel_match, 0070).
  const canCancelHosted = m.ownerHosted && ['open', 'booking', 'confirmed'].includes(m.status) && m.startsAt.getTime() > now;
  const error = action.error ? ownerError(action.error.message) : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={canCancel || canCancelHosted || draft ? 110 : 40} style={{ gap: 14 }}>
        <Header onBack={() => router.back()} backLabel={tr.common.back} title={m.pitchName} />
        <View style={{ gap: 4 }}>
          <T v="h1Sm">{formatLongDateTime(m.startsAt)}</T>
          <T v="muted">{[m.field, FORMAT_LABEL[m.format], tr.ownerMode.seats(m.seats, m.capacity, m.minPlayers)].filter(Boolean).join(' · ')}</T>
          {m.pitchPriceKurus > 0 ? <T v="muted">{tr.ownerMode.matchPrice(formatTRY(m.pitchPriceKurus), formatTRY(m.seatPriceKurus))}</T> : null}
          <StatusChip label={tr.ownerMode.status[m.status] ?? m.status} tone={m.status === 'confirmed' ? 'success' : 'muted'} icon={null} />
        </View>

        {draft ? <OwnerPendingBanner title={tr.ownerMode.draft.title} note={tr.ownerMode.draft.body} /> : null}
        {m.organizer ? (
          <Card style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T v="small">{tr.ownerMode.organizer}</T>
              <T v="bodyBold">{m.organizer.name}</T>
              <T v="small">{[m.organizer.phone ? formatPhone(m.organizer.phone) : null, m.organizer.attendancePct != null ? tr.ownerMode.attendance(m.organizer.attendancePct) : null].filter(Boolean).join(' · ')}</T>
            </View>
            {m.organizer.phone ? (
              <IconButton icon="phone" label={tr.ownerMode.callA11y(m.organizer.name)} onPress={() => Linking.openURL(`tel:${m.organizer!.phone}`)} />
            ) : null}
          </Card>
        ) : null}

        {draft ? null : <T v="kicker">{tr.ownerMode.players}</T>}
        {!draft && !canMark && m.status !== 'played' && m.status !== 'cancelled' ? <T v="small">{tr.ownerMode.checkinLater}</T> : null}
        {!draft && m.players.length === 0 && m.status !== 'cancelled' ? <T v="muted">{tr.ownerMode.noPlayers}</T> : null}
        {m.players.map((p) => {
          const arrived = p.status === 'checked_in';
          return (
            <Card key={p.id} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.sm }}>
              <View style={{ flex: 1, gap: 2 }}>
                <T v="bodySemi">{p.name}</T>
                {p.isOrganizer || p.bench ? <T v="small">{p.isOrganizer ? tr.ownerMode.organizerTag : tr.ownerMode.benchTag}</T> : null}
              </View>
              {canMark && (!arrived || p.checkinMethod === 'organizer') ? (
                <Chip label={tr.ownerMode.arrived} icon={arrived ? 'check' : undefined} selected={arrived}
                  onPress={action.isPending ? undefined : () => action.mutate({ kind: 'arrival', participantId: p.id, arrived: !arrived })} />
              ) : arrived ? <StatusChip label={tr.ownerMode.arrived} /> : null}
            </Card>
          );
        })}
        {error ? <T v="smallBold" color={colors.danger}>{error}</T> : null}
      </Screen>

      {draft ? (
        <StickyBottomBar>
          <Button variant="outlineAccent" label={tr.ownerMode.draft.delete} loading={action.isPending}
            onPress={() => Alert.alert(tr.ownerMode.draft.confirm, undefined, [
              { text: tr.common.cancel, style: 'cancel' },
              { text: tr.ownerMode.draft.delete, style: 'destructive', onPress: () => action.mutate({ kind: 'deleteDraft', matchId: m.id }, {
                onSuccess: () => { setOwnerFlash(tr.ownerMode.flash.draftDeleted); router.back(); } }) },
            ])} />
        </StickyBottomBar>
      ) : null}
      {canCancelHosted ? (
        <StickyBottomBar>
          <Button variant="outlineAccent" label={tr.manage.cancelMatch} loading={cancelHosted.isPending}
            onPress={() => Alert.alert(tr.manage.cancelTitle, tr.manage.cancelBody, [
              { text: tr.manage.cancelKeep, style: 'cancel' },
              { text: tr.manage.cancelMatch, style: 'destructive', onPress: () => cancelHosted.mutate({ matchId: m.id }, {
                onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['owner'] }); setOwnerFlash(tr.ownerMode.flash.cancelled); router.back(); },
                onError: (e) => { queryClient.invalidateQueries({ queryKey: ['owner'] }); Alert.alert(tr.manage.cancelFailed, ownerError(e.message)); },
              }) },
            ])} />
        </StickyBottomBar>
      ) : null}
      {canCancel ? (
        <StickyBottomBar>
          <Button variant="outlineAccent" label={tr.ownerMode.cancelHour} onPress={() => { action.reset(); setCancelling(true); }} />
        </StickyBottomBar>
      ) : null}
      {cancelling ? (
        <Sheet onClose={() => setCancelling(false)} label={tr.common.close} top={300}>
          <T v="titleLg">{tr.ownerMode.cancelTitle}</T>
          <ChipRow wrap>
            {(['unavailable', 'double_booked'] as const).map((r) => (
              <Chip key={r} label={tr.ownerMode.cancelReasons[r]} selected={reason === r} onPress={() => setReason(r)} />
            ))}
          </ChipRow>
          <NoticeBox icon="info">{tr.ownerMode.cancelNote}</NoticeBox>
          {error ? <T v="smallBold" color={colors.danger}>{error}</T> : null}
          <Button variant="outlineAccent" label={tr.ownerMode.cancelConfirm} disabled={!reason} loading={action.isPending}
            onPress={() => reason && action.mutate({ kind: 'cancelBooking', matchId: m.id, reason }, {
              onSuccess: () => { setCancelling(false); setOwnerFlash(tr.ownerMode.flash.hourCancelled); router.back(); } })} />
        </Sheet>
      ) : null}
    </View>
  );
}
