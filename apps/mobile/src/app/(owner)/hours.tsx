import { useState } from 'react';
import { Alert, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, Chip, ChipRow, OwnerNoPitch, OwnerPendingBanner, OwnerPitchBar, Screen, Stack, T, Loading } from '@/components';
import { colors, fonts, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayLabel, formatTime, formatTRY, istanbulDateAt } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { useOwnerAction, useOwnerPitch, useOwnerWeek, type Slot } from '@/lib/owner';
import { slotsOnDay } from '@/lib/slots';
import { setSelectedPitchId } from '@/lib/pitchSelection';

const DAYS = Array.from({ length: 7 }, (_, i) => i);
const HOURS = Array.from({ length: 16 }, (_, i) => i + 8); // 08:00–23:00, as in Maç kur

/**
 * Owner mode → Boş saatler: tap closed hours to pick them, set the hourly price and open them. Open hours
 * can be closed or used for the owner's own match; booked ones open the match. Any managed pitch posts
 * hours (10m); while the claim is pending they wait for approval.
 */
export default function OwnerHours() {
  const router = useRouter();
  const loc = useMyLocation();
  const { pitches, pitch, pending, loading, isError, refetch } = useOwnerPitch(loc);
  const { data: week, isError: weekError, refetch: refetchWeek } = useOwnerWeek(pitch?.id);
  const action = useOwnerAction();
  const [day, setDay] = useState(0);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [price, setPrice] = useState<string>();
  const [message, setMessage] = useState<string | null>(null);

  if (loading || isError) return <Loading error={isError} onRetry={refetch} />;
  if (!pitch) return <OwnerNoPitch />;
  if (!week) return <Loading error={weekError} onRetry={refetchWeek} />;

  const priceText = price ?? String((week.lastPriceKurus ?? 280000) / 100);
  const priceKurus = Math.round(Number(priceText.replace(',', '.')) * 100);
  const daySlots = slotsOnDay(week.slots, day);
  const now = Date.now();
  const key = (field: string, h: number) => `${field}|${h}`;
  const toggle = (k: string) => { const n = new Set(picked); if (n.has(k)) n.delete(k); else n.add(k); setPicked(n); setMessage(null); };

  const open = () => {
    const items = [...picked].map((k) => { const [field, h] = k.split('|'); return { field, startsAt: istanbulDateAt(day, Number(h)), priceKurus }; });
    action.mutate({ kind: 'post', pitchId: pitch.id, items }, {
      onSuccess: (n) => { setPicked(new Set()); setMessage(tr.ownerMode.opened(n ?? items.length)); },
      onError: (e) => setMessage(tr.ownerMode.errors[e.message] ?? tr.ownerMode.errors.generic),
    });
  };

  const onFree = (s: Slot) => Alert.alert(`${s.field} · ${formatTime(s.startsAt)}`, formatTRY(s.priceKurus), [
    { text: tr.ownerMode.closeSlot, style: 'destructive', onPress: () => action.mutate({ kind: 'close', slotId: s.id },
      { onError: (e) => setMessage(tr.ownerMode.errors[e.message] ?? tr.ownerMode.errors.generic) }) },
    { text: tr.ownerMode.hostHere, onPress: () => { setSelectedPitchId(pitch.id); router.push({ pathname: '/create', params: { slot: s.id } }); } },
    { text: tr.common.cancel, style: 'cancel' },
  ]);

  return (
    <Screen backdrop="lines" bottomSpace={sizes.tabBar} style={{ gap: 14 }}>
      <OwnerPitchBar title={tr.ownerMode.tabs.hours} pitches={pitches} pitch={pitch} />
      {pending ? <OwnerPendingBanner /> : null}
      <>
          <T v="small">{tr.ownerMode.hoursHint}</T>
          <Button small variant="secondary" icon="doc" label={tr.ownerMode.importCta} onPress={() => router.push('/owner-import')} />
          <ChipRow>{DAYS.map((d) => <Chip key={d} label={formatDayLabel(istanbulDateAt(d, 12))} selected={d === day} onPress={() => { setDay(d); setPicked(new Set()); }} />)}</ChipRow>
          {picked.size > 0 ? (
            <Card highlight style={{ gap: space.sm }}>
              <T v="small">{tr.ownerMode.price}</T>
              <TextInput accessibilityLabel={tr.ownerMode.price} value={priceText} onChangeText={setPrice} keyboardType="number-pad"
                selectionColor={colors.accent} style={{ fontFamily: fonts.bodyBold, fontSize: 18, color: colors.text, padding: 0 }} />
              <Button label={tr.ownerMode.open(picked.size)} loading={action.isPending} disabled={!(priceKurus >= 0)} onPress={open} />
            </Card>
          ) : null}
          {message ? <T v="smallBold" color={colors.gold}>{message}</T> : null}
          {week.fields.map((field) => (
            <Stack key={field} gap={6}>
              <T v="kicker">{field}</T>
              <ChipRow wrap>
                {HOURS.filter((h) => istanbulDateAt(day, h).getTime() > now).map((h) => {
                  const t = `${String(h).padStart(2, '0')}:00`;
                  const s = daySlots.find((x) => x.field === field && formatTime(x.startsAt) === t);
                  const k = key(field, h);
                  if (s?.matchId) return <Chip key={k} icon="lock" label={`${t} · ${tr.ownerMode.bookedChip}`} onPress={() => router.push(`/owner-match/${s.matchId}`)} />;
                  if (s?.pending) return <Chip key={k} icon="clock" label={`${t} · ${tr.ownerMode.pendingChip}`} onPress={() => onFree(s)} />;
                  if (s) return <Chip key={k} icon="check" selected label={`${t} · ${formatTRY(s.priceKurus)}`} onPress={() => onFree(s)} />;
                  return <Chip key={k} icon={picked.has(k) ? 'plus' : undefined} selected={picked.has(k)} label={t} onPress={() => toggle(k)} />;
                })}
              </ChipRow>
            </Stack>
          ))}
      </>
      <View style={{ height: space.md }} />
    </Screen>
  );
}
