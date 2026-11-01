import { useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Chip, ChipRow, Header, Input, OwnerNoPitch, OwnerPendingBanner, Screen, Stack, StickyBottomBar, T, Loading } from '@/components';
import { colors, fonts, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_CAPACITY, FORMAT_LABEL, formatDayLabel, formatTRY, istanbulDateAt, seatPriceKurus, type MatchFormat } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { ownerError, setOwnerFlash, useOwnerPitch, useOwnerWeek } from '@/lib/owner';
import { useCreateMatch } from '@/lib/queries';

const FORMATS: MatchFormat[] = ['5v5', '6v6', '7v7'];
const DAYS = Array.from({ length: 7 }, (_, i) => i);
const HOURS = Array.from({ length: 16 }, (_, i) => i + 8); // 08:00–23:00
// create_match refuses a start inside the join deadline (3 h by default).
const LEAD_MS = 3 * 3600_000;

/**
 * Owner mode → AI ile maç kur → "Elle kur" (10m, 10n): the owner opens a match at their pitch without a seat. Field, day,
 * hour and format; the price starts from the last hourly price. While the claim is pending it is a
 * draft that goes live on approval.
 */
export default function OwnerCreate() {
  const router = useRouter();
  const loc = useMyLocation();
  const { pitch, pending, loading, isError, refetch } = useOwnerPitch(loc);
  // ?day= from Maçlar's "Maç kur" on a chosen day.
  const params = useLocalSearchParams<{ day?: string }>();
  const [day, setDay] = useState(() => Math.min(6, Math.max(0, Number(params.day) || 0)));
  const { data: week, isError: weekError, refetch: refetchWeek } = useOwnerWeek(pitch?.id);
  const create = useCreateMatch();
  const [field, setField] = useState<string>();
  const [hour, setHour] = useState<number>();
  const [fmt, setFmt] = useState<MatchFormat>('7v7');
  const [price, setPrice] = useState<string>();
  const [error, setError] = useState<string | null>(null);

  if (!loading && !isError && !pitch) return <OwnerNoPitch />;
  if (!pitch || !week) return <Loading error={isError || weekError} onRetry={() => { refetch(); refetchWeek(); }} />;

  const f = field ?? week.fields[0];
  const priceText = price ?? String((week.lastPriceKurus ?? 280000) / 100);
  const priceKurus = Math.round(Number(priceText.replace(',', '.')) * 100);
  // Free = not past the lead time and no match on this field (assert_owner_slot).
  const busy = (h: number) => {
    const start = istanbulDateAt(day, h).getTime();
    return week.matches.some((m) => m.field === f && m.startsAt.getTime() < start + 3600_000 && m.endsAt.getTime() > start);
  };
  const hours = HOURS.filter((h) => istanbulDateAt(day, h).getTime() > Date.now() + LEAD_MS && !busy(h));

  const submit = () => {
    if (hour == null) return;
    setError(null);
    create.mutate({ pitchId: pitch.id, startsAt: istanbulDateAt(day, hour), format: fmt, pitchPriceKurus: priceKurus,
      minPlayers: FORMAT_CAPACITY[fmt] - 2, asOwner: true, fieldLabel: f }, {
      onSuccess: () => { setOwnerFlash(pending ? tr.ownerMode.flash.prepared(1) : tr.ownerMode.flash.opened(1)); router.back(); },
      onError: (e) => setError(ownerError(e.message)),
    });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={130} style={{ gap: 14 }}>
        <Header onBack={() => router.back()} backIcon="x" backLabel={tr.common.close} />
        <T v="h1">{tr.ownerMode.create.title}</T>
        <T v="muted">{tr.ownerMode.create.intro(pitch.name)}</T>
        {week.fields.length > 1 ? (
          <Stack gap={6}>
            <T v="kicker">{tr.ownerMode.create.field}</T>
            <ChipRow wrap>{week.fields.map((x) => <Chip key={x} label={x} selected={x === f} onPress={() => { setField(x); setHour(undefined); }} />)}</ChipRow>
          </Stack>
        ) : null}
        <Stack gap={6}>
          <T v="kicker">{tr.ownerMode.create.day}</T>
          <ChipRow>{DAYS.map((d) => <Chip key={d} label={formatDayLabel(istanbulDateAt(d, 12))} selected={d === day} onPress={() => { setDay(d); setHour(undefined); }} />)}</ChipRow>
        </Stack>
        <Stack gap={6}>
          <T v="kicker">{tr.ownerMode.create.hour}</T>
          {hours.length ? (
            <ChipRow wrap>{hours.map((h) => <Chip key={h} label={`${String(h).padStart(2, '0')}:00`} selected={h === hour} onPress={() => setHour(h)} />)}</ChipRow>
          ) : <T v="small">{tr.ownerMode.create.noHours}</T>}
        </Stack>
        <Stack gap={6}>
          <T v="kicker">{tr.ownerMode.create.format}</T>
          <ChipRow>{FORMATS.map((x) => <Chip key={x} label={FORMAT_LABEL[x]} selected={x === fmt} onPress={() => setFmt(x)} />)}</ChipRow>
        </Stack>
        <Stack gap={6}>
          <T v="kicker">{tr.ownerMode.create.price}</T>
          <Input accessibilityLabel={tr.ownerMode.create.price} value={priceText} onChangeText={setPrice} keyboardType="number-pad"
            selectionColor={colors.accent} style={{ fontFamily: fonts.bodyBold, fontSize: 18, color: colors.text, padding: 0 }} />
          {priceKurus >= 0 ? <T v="small">{tr.ownerMode.create.perSeat(formatTRY(seatPriceKurus(priceKurus, FORMAT_CAPACITY[fmt])))}</T> : null}
        </Stack>
        {pending ? <OwnerPendingBanner note={tr.ownerMode.create.draftNote} /> : null}
        {error ? <T v="smallBold" color={colors.danger}>{error}</T> : null}
        <View style={{ height: space.md }} />
      </Screen>
      <StickyBottomBar>
        <Button label={pending ? tr.ownerMode.create.submitDraft : tr.ownerMode.create.submit} disabled={hour == null || !(priceKurus >= 0)}
          loading={create.isPending} onPress={submit} />
      </StickyBottomBar>
    </View>
  );
}
