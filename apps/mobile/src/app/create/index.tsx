import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button, Card, Checkbox, Header, Icon, IconButton, Screen, Segmented, Stack, StatusChip, StickyBottomBar, Switch, T } from '@/components';
import { colors, fonts, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_CAPACITY, FORMAT_LABEL, formatLongDate, formatTRY, seatPriceKurus, type MatchFormat } from '@/lib/format';
import { draftTime } from '@/lib/mock';
import { useMyLocation } from '@/lib/location';
import { usePitches, useCreateMatch } from '@/lib/queries';
import { useSelectedPitchId } from '@/lib/pitchSelection';

const FORMATS = ['5v5', '6v6', '7v7'] as MatchFormat[];

function PickerButton({ label, value, onPress }: { label: string; value: string; onPress?: () => void }) {
  return (
    <Stack gap={6} style={{ flex: 1 }}>
      <T v="label">{label}</T>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} onPress={onPress} style={{ height: 52, paddingHorizontal: 14, borderRadius: radii.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, justifyContent: 'center' }}>
        <T v="bodySemi">{value}</T>
      </Pressable>
    </Stack>
  );
}

// 5 days out at 21:00 Istanbul — there is no date/time picker component or design yet
// (see PickerButton above), so this mirrors the static date/time the screen already shows.
function draftStartsAt(): Date {
  const day = new Date(Date.now() + 5 * 864e5);
  return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), 18, 0, 0));
}

export default function CreateMatch() {
  const router = useRouter();
  const loc = useMyLocation();
  const { data: pitches = [] } = usePitches(loc);
  const selectedPitchId = useSelectedPitchId();
  const pitch = pitches.find((p) => p.id === selectedPitchId) ?? pitches[0];
  const [fmt, setFmt] = useState(2);
  const [threshold, setThreshold] = useState(12);
  const [price, setPrice] = useState('2800');
  const [women, setWomen] = useState(false);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cap = FORMAT_CAPACITY[FORMATS[fmt]];
  const date = draftStartsAt();
  const createMatch = useCreateMatch();

  const changeFormat = (i: number) => { setFmt(i); setThreshold(FORMAT_CAPACITY[FORMATS[i]] - 2); };
  const priceKurus = Math.round(Number(price.replace(',', '.')) * 100);
  const canPublish = checked && !!pitch && Number.isFinite(priceKurus) && priceKurus > 0;

  const publish = () => {
    if (!pitch) return;
    setError(null);
    setBusy(true);
    createMatch.mutate(
      { pitchId: pitch.id, startsAt: date, format: FORMATS[fmt], pitchPriceKurus: priceKurus, minPlayers: threshold, womenOnly: women },
      {
        onSuccess: (id) => router.replace(`/create/published?id=${id}`),
        onError: (err: Error) => {
          setBusy(false);
          const key = err.message as keyof typeof tr.create.errors;
          setError(tr.create.errors[key] ?? tr.create.errors.generic);
        },
      },
    );
  };

  if (!pitch) return null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={130} style={{ gap: 14 }}>
        <Header onBack={() => router.back()} backIcon="x" backLabel={tr.common.close} title={tr.create.title} bigTitle right={<View style={{ paddingRight: space.sm }}><StatusChip label={tr.create.free} icon={null} /></View>} />
        <Stack gap={6}>
          <T v="label">{tr.create.pitch}</T>
          <Card onPress={() => router.push('/create/pitch')} accessibilityLabel={`${tr.create.pitch}: ${pitch.name}`} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, borderRadius: radii.lg }}>
            <Icon name="pin" size={20} color={colors.accent} />
            <View style={{ flex: 1, gap: 2 }}>
              <T v="bodyBold" style={{ fontSize: 16 }}>{pitch.name}</T>
              <T v="small">{pitch.indoor ? tr.explore.indoor : tr.explore.outdoor} · {pitch.isPartner ? tr.match.autoBooking : tr.create.byPhoneLong}</T>
            </View>
            <Icon name="chevron" size={18} color={colors.textMuted} />
          </Card>
        </Stack>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <PickerButton label={tr.create.date} value={formatLongDate(date)} />
          <PickerButton label={tr.create.time} value={draftTime} />
        </View>
        <Stack gap={6}>
          <T v="label">{tr.create.format}</T>
          <Segmented items={FORMATS.map((f) => FORMAT_LABEL[f])} value={fmt} onChange={changeFormat} />
        </Stack>
        <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: radii.lg }}>
          <View style={{ gap: 2 }}>
            <T v="small">{tr.create.hourly}</T>
            <TextInput
              accessibilityLabel={tr.create.hourly}
              value={price}
              onChangeText={setPrice}
              keyboardType="number-pad"
              placeholder="2800"
              placeholderTextColor={colors.textMuted}
              selectionColor={colors.accent}
              style={{ fontFamily: fonts.bodyBold, fontSize: 18, color: colors.text, padding: 0, minWidth: 80 }}
            />
          </View>
          <View style={{ alignItems: 'flex-end', gap: 2 }}>
            <T v="price" color={colors.accent}>{tr.create.perPerson(formatTRY(Number.isFinite(priceKurus) ? seatPriceKurus(priceKurus, cap) : 0))}</T>
            <T v="small" style={{ fontSize: 12 }}>{tr.create.feeFromPlayer(formatTRY(1500))}</T>
          </View>
        </Card>
        <Card style={{ padding: 0, gap: 0, borderRadius: radii.lg }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <T v="bodySemi">{tr.create.threshold}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <IconButton icon="minus" label={tr.create.decrease} size={36} onPress={() => setThreshold((t) => Math.max(6, t - 1))} />
              <T style={{ fontFamily: fonts.display, fontSize: 22, color: colors.text, minWidth: 24, textAlign: 'center' }}>{threshold}</T>
              <IconButton icon="plus" label={tr.create.increase} size={36} onPress={() => setThreshold((t) => Math.min(cap, t + 1))} />
            </View>
          </View>
          <Pressable accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, height: 52, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <T v="bodySemi">{tr.create.deadline}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <T v="muted">{tr.create.deadlineValue(3)}</T>
              <Icon name="chevron" size={16} color={colors.textMuted} />
            </View>
          </Pressable>
          <View style={{ paddingHorizontal: 14 }}>
            <Switch label={tr.create.womenOnly} value={women} onValueChange={setWomen} />
          </View>
        </Card>
        <Checkbox checked={checked} onChange={setChecked} accessibilityLabel={tr.create.checkedPitch}>
          <T v="body" style={{ fontSize: 14, lineHeight: 20 }}>{tr.create.checkedPitch}</T>
        </Checkbox>
        {error ? <T v="smallBold" color={colors.accent}>{error}</T> : null}
      </Screen>
      <StickyBottomBar>
        <Button label={tr.create.publish} disabled={!canPublish} loading={busy} onPress={publish} />
        <T v="small" style={{ textAlign: 'center', fontSize: 12 }}>{tr.create.publishNote}</T>
      </StickyBottomBar>
    </View>
  );
}
