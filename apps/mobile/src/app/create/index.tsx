import { useEffect, useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import Svg, { Circle, Line, Rect } from 'react-native-svg';
import { AngledBox, Button, Calendar, Card, Checkbox, Chip, ChipRow, Field, Header, Icon, IconButton, InfoRow, Screen, Sheet, Stack, StepTabs, StickyBottomBar, Switch, T, Loading } from '@/components';
import { colors, fonts, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_CAPACITY, FORMAT_LABEL, formatDayTime, formatLongDate, formatTime, formatTRY, istanbulDateAt, seatPriceKurus, timeRange, type MatchFormat } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { uploadMatchMedia, useCreateMatch, useMyProfile, usePitch, type MediaPick } from '@/lib/queries';
import { usePitchSlots } from '@/lib/owner';
import { nextHour, slotsOnDay } from '@/lib/slots';
import { useAppMode } from '@/lib/mode';
import { setSelectedPitchId, useSelectedPitchId } from '@/lib/pitchSelection';
import { PitchPicker } from './pitch';

const FORMATS = ['5v5', '6v6', '7v7'] as MatchFormat[];

function PickerButton({ label, value, onPress }: { label: string; value: string; onPress?: () => void }) {
  return (
    <Stack gap={6} style={{ flex: 1 }}>
      <T v="kicker">{label}</T>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${value}`} onPress={onPress}>
        <AngledBox cut="button" fill={colors.panel} stroke={colors.line} style={{ height: 52, paddingHorizontal: 18, justifyContent: 'center' }}>
          <T v="condensed" numberOfLines={1}>{value}</T>
        </AngledBox>
      </Pressable>
    </Stack>
  );
}

/** Big game-mode tile (design: OYUN MODU): a tiny pitch with the format's dots, "7V7" and the squad size. */
function FormatTile({ format, on, onPress }: { format: MatchFormat; on: boolean; onPress: () => void }) {
  const fg = on ? colors.onAccent : colors.text;
  const side = Number(format[0]);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={FORMAT_LABEL[format]} accessibilityState={{ selected: on }} onPress={onPress} style={{ flex: 1 }}>
      <AngledBox cut="button" gradient={on ? [colors.cardGoldA, colors.goldFillB] : undefined} fill={on ? undefined : colors.panel} stroke={on ? undefined : colors.line}
        style={{ height: 96, alignItems: 'center', justifyContent: 'center', gap: 4 }}>
        <Svg width={46} height={28} viewBox="0 0 46 30" fill="none" stroke={fg} strokeWidth={1.2}>
          <Rect x={0.6} y={0.6} width={44.8} height={28.8} /><Line x1={23} y1={0.6} x2={23} y2={29.4} />
          {Array.from({ length: Math.min(side, 4) }, (_, i) => <Circle key={i} cx={6 + (i % 2) * 8} cy={8 + Math.floor(i / 2) * 14} r={2} fill={fg} />)}
          {Array.from({ length: Math.min(side, 4) }, (_, i) => <Circle key={`b${i}`} cx={40 - (i % 2) * 8} cy={8 + Math.floor(i / 2) * 14} r={2} fill={fg} />)}
        </Svg>
        <T v="h1Sm" color={fg} style={{ fontSize: 24, lineHeight: 24 }}>{format.toUpperCase()}</T>
        <T v="label" color={fg} style={{ fontSize: 10, lineHeight: 12 }}>{tr.create.squadSize(FORMAT_CAPACITY[format])}</T>
      </AngledBox>
    </Pressable>
  );
}

// How far ahead the calendar lets a match be set (create_match has no upper limit).
const MAX_DAY = 30;
const HOURS = Array.from({ length: 16 }, (_, i) => i + 8);
// Must match create_match's allowed p_deadline_hours.
const DEADLINES = [1, 3, 6, 24] as const;
// Must match create_match's allowed p_duration_minutes (0039).
const DURATIONS = [60, 90, 120] as const;
// match_media_slot (0043) allows as many per match.
const MAX_MEDIA = 6;
const TILE = 96;

export default function CreateMatch() {
  const router = useRouter();
  const loc = useMyLocation();
  const selectedPitchId = useSelectedPitchId();
  const { data: pitch, isError, refetch } = usePitch(selectedPitchId, loc);
  const [fmt, setFmt] = useState(2);
  const [threshold, setThreshold] = useState(12);
  const [price, setPrice] = useState('2800');
  const [women, setWomen] = useState(false);
  const [freePitch, setFreePitch] = useState(false);
  const [checked, setChecked] = useState(false);
  const mode = useAppMode();
  const { slot: slotParam } = useLocalSearchParams<{ slot?: string }>();
  const [slotId, setSlotId] = useState<string | undefined>(slotParam);
  const [kadroBende, setKadroBende] = useState(false);
  const { data: me } = useMyProfile();
  const [field, setField] = useState<string | undefined>(undefined);
  const [day, setDay] = useState(1);
  const [hour, setHour] = useState(21);
  const [deadlineH, setDeadlineH] = useState<(typeof DEADLINES)[number]>(3);
  const [picker, setPicker] = useState<'date' | 'time' | 'deadline' | null>(null);
  const [step, setStep] = useState(0);
  const [duration, setDuration] = useState<(typeof DURATIONS)[number]>(60);
  const [isPrivate, setIsPrivate] = useState(false);
  const [bench, setBench] = useState(0);
  const [note, setNote] = useState('');
  const [media, setMedia] = useState<MediaPick[]>([]);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cap = FORMAT_CAPACITY[FORMATS[fmt]];
  // A partner pitch's posted hours (10l): picking one fixes the time, field and price; no call needed.
  const { data: slots = [] } = usePitchSlots(selectedPitchId, true);
  const slot = slots.find((x) => x.id === slotId);
  const second = slot ? nextHour(slots, slot) : undefined;
  const slotIds = slot ? (duration > 60 && second ? [slot.id, second.id] : [slot.id]) : undefined;
  const date = slot ? slot.startsAt : istanbulDateAt(day, hour);
  const startsOk = (d: number, h: number) => istanbulDateAt(d, h).getTime() >= Date.now() + deadlineH * 3600e3;
  const fillHours = 12; // app_config.slot_fill_hours
  const slotTooSoon = !!slot && !kadroBende && slot.startsAt.getTime() < Date.now() + fillHours * 3600e3;
  const timeOk = slot ? slot.startsAt.getTime() >= Date.now() + deadlineH * 3600e3 && !slotTooSoon : startsOk(day, hour);
  const createMatch = useCreateMatch();

  const changeFormat = (i: number) => { setFmt(i); setThreshold(FORMAT_CAPACITY[FORMATS[i]] - 2); };
  // Each create flow starts on the map; the choice is forgotten when the flow closes.
  useEffect(() => () => setSelectedPitchId(undefined), []);
  // A newly picked pitch fills format and price from its last match (set during render, not in an effect).
  const [filledFor, setFilledFor] = useState<string>();
  if (pitch && pitch.id !== filledFor) {
    setFilledFor(pitch.id);
    const last = pitch.lastMatch;
    // Public pitches are always free (create_match enforces it too).
    if (pitch.isPublic) setFreePitch(true);
    else if (last) {
      const i = FORMATS.indexOf(last.format);
      if (i >= 0) changeFormat(i);
      setFreePitch(last.pitchPriceKurus === 0);
      if (last.pitchPriceKurus > 0) setPrice(String(last.pitchPriceKurus / 100));
    }
  }
  const priceKurus = slot ? (slotIds ?? []).reduce((sum, id) => sum + (slots.find((x) => x.id === id)?.priceKurus ?? 0), 0)
    : freePitch ? 0 : Math.round(Number(price.replace(',', '.')) * 100);
  // Owner mode at my own pitch hosts without a seat; player mode plays (server re-checks ownership).
  const asOwner = mode === 'owner' && !!pitch?.iOwn;
  const kadroEligible = !asOwner && !!me && me.matchesPlayed >= 2 && (me.reliabilityPct ?? 0) >= 80;
  // No call needed: a posted hour, my own pitch, or hosting as its owner.
  const noCall = asOwner || !!slot || !!pitch?.iOwn;
  const fields = pitch ? (pitch.fieldLabels?.length ? pitch.fieldLabels : Array.from({ length: pitch.pitchCount }, (_, i) => tr.create.fieldN(i + 1))) : [];
  const pickedField = field && fields.includes(field) ? field : fields[0];
  const canPublish = (checked || noCall) && !!pitch && timeOk && Number.isFinite(priceKurus) && (freePitch || priceKurus > 0 || !!slot);

  const publish = () => {
    if (!pitch) return;
    setError(null);
    setBusy(true);
    createMatch.mutate(
      { pitchId: pitch.id, startsAt: date, format: FORMATS[fmt], pitchPriceKurus: priceKurus, minPlayers: threshold, deadlineHours: deadlineH, womenOnly: women, asOwner, fieldLabel: asOwner ? pickedField : undefined,
        durationMinutes: duration, isPrivate, note: note.trim(), benchSlots: bench, slotIds, kadroBende: !!slot && kadroBende },
      {
        // The match exists now (the upload path needs its id); a failed upload doesn't undo it.
        onSuccess: async (id) => {
          let failed = false;
          for (const m of media) await uploadMatchMedia(id, m).catch(() => { failed = true; });
          if (failed) Alert.alert(tr.create.mediaFailed);
          router.replace(`/create/published?id=${id}`);
        },
        onError: (err: Error) => {
          setBusy(false);
          const key = err.message as keyof typeof tr.create.errors;
          setError(tr.create.errors[key] ?? tr.create.errors.generic);
        },
      },
    );
  };

  // Up to 6; iOS converts videos to 720p H.264 MP4 (small, plays on Android too). Over 30 s or 50 MB is left out.
  const pickMedia = async () => {
    setMediaError(null);
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'], allowsMultipleSelection: true, selectionLimit: MAX_MEDIA - media.length, quality: 1,
      videoExportPreset: ImagePicker.VideoExportPreset.H264_1280x720,
    });
    if (picked.canceled) return;
    const fits = (a: ImagePicker.ImagePickerAsset) => a.type !== 'video' || ((a.duration ?? 0) <= 31_000 && (a.fileSize ?? 0) <= 50 * 1024 * 1024);
    if (!picked.assets.every(fits)) setMediaError(tr.create.mediaTooBig);
    setMedia([...media, ...picked.assets.filter(fits).map((a): MediaPick => ({
      uri: a.uri, type: a.type === 'video' ? 'video' : 'image', width: a.width, height: a.height, mimeType: a.mimeType,
    }))].slice(0, MAX_MEDIA));
  };

  if (!selectedPitchId) return <PitchPicker first />;
  if (!pitch) return <Loading error={isError} onRetry={refetch} />;

  const durationLabel = tr.create.durationValue(duration);
  const seatLabel = freePitch ? tr.create.freePitchSeat : tr.create.perPerson(formatTRY(Number.isFinite(priceKurus) ? seatPriceKurus(priceKurus, cap) : 0));

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={130} style={{ gap: 14 }}>
        <Header onBack={() => router.back()} backIcon="x" backLabel={tr.common.close} title={tr.create.title} bigTitle />
        {/* Every field has a default, so any step can be opened. */}
        <StepTabs steps={tr.create.steps} step={step} onStep={setStep} />

        {step === 0 ? (
          <>
            <Stack gap={6}>
              <T v="kicker">{tr.create.pitch}</T>
              <Card onPress={() => router.push('/create/pitch')} accessibilityLabel={`${tr.create.pitch}: ${pitch.name}`} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, borderRadius: radii.lg }}>
                <Icon name="pin" size={20} color={colors.accent} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T v="bodyBold" style={{ fontSize: 16 }}>{pitch.name}</T>
                  <T v="small">{pitch.indoor ? tr.explore.indoor : tr.explore.outdoor} · {pitch.isPublic ? tr.create.publicFree : pitch.isPartner ? tr.match.autoBooking : tr.create.byPhoneLong}</T>
                </View>
                <Icon name="chevron" size={18} color={colors.textMuted} />
              </Card>
              {pitch.iOwn ? null : pitch.claimPending ? <T v="small">{tr.owner.claimPendingNote}</T> : (
                <T v="small" color={colors.textMuted} style={{ textDecorationLine: 'underline' }} accessibilityRole="link"
                  onPress={() => router.push({ pathname: '/settings/claim', params: { pitchId: pitch.id, name: pitch.name } })}>{tr.owner.ownThis}</T>
              )}
            </Stack>
            {asOwner && !slot ? (
              <Card style={{ gap: space.md, borderRadius: radii.lg }}>
                <T v="small">{tr.create.asOwnerNote}</T>
                <T v="kicker">{tr.create.whichField}</T>
                <ChipRow wrap>{fields.map((f) => <Chip key={f} label={f} selected={f === pickedField} onPress={() => setField(f)} />)}</ChipRow>
              </Card>
            ) : null}
          </>
        ) : null}

        {step === 1 ? (
          <>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <PickerButton label={tr.create.date} value={formatLongDate(date)} onPress={() => setPicker('date')} />
              <PickerButton label={tr.create.time} value={slot ? `${formatTime(slot.startsAt)}–${formatTime(new Date(slot.startsAt.getTime() + duration * 60e3))}` : timeRange(hour, duration)}
                onPress={() => { setSlotId(undefined); setPicker('time'); }} />
            </View>
            {slots.length > 0 && !asOwner ? (
              <Card highlight={!!slot} style={{ gap: space.sm, borderRadius: radii.lg }}>
                <T v="kicker" color={colors.accent}>{tr.slots.title}</T>
                <T v="small">{tr.slots.note}</T>
                {slotsOnDay(slots, day).length === 0 ? <T v="small">{tr.slots.none}</T> : null}
                <ChipRow wrap>
                  {slotsOnDay(slots, day).map((x) => (
                    <Chip key={x.id} label={tr.slots.chip(formatTime(x.startsAt), x.field, formatTRY(x.priceKurus))} selected={x.id === slotId}
                      onPress={() => { setSlotId(x.id); setDuration(60); }} />
                  ))}
                  <Chip label={tr.slots.other} selected={!slot} onPress={() => { setSlotId(undefined); setKadroBende(false); }} />
                </ChipRow>
                {slot && kadroEligible ? (
                  <>
                    <Switch label={tr.slots.kadroBende} value={kadroBende} onValueChange={setKadroBende} />
                    {kadroBende ? <T v="small">{tr.slots.kadroBendeNote}</T> : null}
                  </>
                ) : null}
                {slotTooSoon ? <T v="smallBold" color={colors.danger}>{tr.create.errors.slot_too_soon}</T> : null}
              </Card>
            ) : null}
            <Stack gap={6}>
              <T v="kicker">{tr.create.duration}</T>
              <ChipRow wrap>{DURATIONS.filter((d) => !slot || d === 60 || second).map((d) => <Chip key={d} label={tr.create.durationValue(d)} selected={d === duration} onPress={() => setDuration(d)} />)}</ChipRow>
            </Stack>
            <Stack gap={6}>
              <T v="kicker">{tr.create.format}</T>
              <View style={{ flexDirection: 'row', gap: space.sm }}>{FORMATS.map((f, i) => <FormatTile key={f} format={f} on={i === fmt} onPress={() => changeFormat(i)} />)}</View>
            </Stack>
            <Card style={{ gap: space.sm, borderRadius: radii.lg, paddingVertical: space.xs }}>
              <Switch label={tr.create.bench} value={bench > 0} onValueChange={(v) => setBench(v ? 1 : 0)} />
              {bench > 0 ? (
                <View style={{ gap: space.sm, paddingBottom: space.sm }}>
                  <ChipRow>{[1, 2, 3].map((n) => <Chip key={n} label={tr.create.benchN(n)} selected={n === bench} onPress={() => setBench(n)} />)}</ChipRow>
                  <T v="small">{tr.create.benchNote}</T>
                </View>
              ) : null}
            </Card>
            <Card style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: radii.lg }}>
              <View style={{ gap: 2 }}>
                <T v="small">{tr.create.hourly}</T>
                {slot ? <T v="bodyBold" style={{ fontSize: 18 }}>{`${formatTRY(priceKurus)} · ${tr.slots.priceLocked}`}</T>
                : freePitch ? <T v="bodyBold" style={{ fontSize: 18 }}>{tr.create.freePitchValue}</T> : (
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
                )}
              </View>
              <View style={{ alignItems: 'flex-end', gap: 2 }}>
                <T v="price" color={colors.accent}>{seatLabel}</T>
                <T v="small" style={{ fontSize: 12 }}>{tr.create.cashNote}</T>
              </View>
            </Card>
            <Stack gap={6}>
              <T v="kicker">{tr.create.visibility}</T>
              <ChipRow wrap>
                <Chip label={tr.create.publicMatch} icon="users" selected={!isPrivate} onPress={() => setIsPrivate(false)} />
                <Chip label={tr.create.privateMatch} icon="lock" selected={isPrivate} onPress={() => setIsPrivate(true)} />
              </ChipRow>
              {isPrivate ? <T v="small">{tr.create.privateNote}</T> : null}
            </Stack>
            <Card style={{ padding: 0, gap: 0, borderRadius: radii.lg }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                <T v="bodySemi">{tr.create.threshold}</T>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <IconButton icon="minus" label={tr.create.decrease} size={36} onPress={() => setThreshold((t) => Math.max(6, t - 1))} />
                  <T style={{ fontFamily: fonts.display, fontSize: 22, color: colors.text, minWidth: 24, textAlign: 'center' }}>{threshold}</T>
                  <IconButton icon="plus" label={tr.create.increase} size={36} onPress={() => setThreshold((t) => Math.min(cap, t + 1))} />
                </View>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={`${tr.create.deadline}: ${tr.create.deadlineValue(deadlineH)}`} onPress={() => setPicker('deadline')} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, height: 52, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                <T v="bodySemi">{tr.create.deadline}</T>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <T v="muted">{tr.create.deadlineValue(deadlineH)}</T>
                  <Icon name="chevron" size={16} color={colors.textMuted} />
                </View>
              </Pressable>
              <View style={{ paddingHorizontal: 14, borderBottomWidth: 1, borderBottomColor: colors.border }}>
                {pitch.isPublic ? <T v="bodySemi" style={{ paddingVertical: 14 }}>{tr.create.publicFree}</T> : <Switch label={tr.create.freePitch} value={freePitch} onValueChange={setFreePitch} />}
              </View>
              <View style={{ paddingHorizontal: 14 }}>
                <Switch label={tr.create.womenOnly} value={women} onValueChange={setWomen} />
              </View>
            </Card>
          </>
        ) : null}

        {step === 2 ? (
          <>
            {/* The match as players will see it: a volt match card (design/fifa CreateSummary). */}
            <Stack gap={6}>
              <T v="kicker">{tr.create.summaryTitle}</T>
              <View accessible accessibilityLabel={[pitch.name, `${formatLongDate(date)} ${timeRange(hour, duration)}`, `${FORMAT_LABEL[FORMATS[fmt]]} · ${durationLabel}`, seatLabel,
                tr.create.cardConfirm(threshold, cap), bench ? tr.create.benchN(bench) : '', `${tr.create.deadline}: ${tr.create.deadlineValue(deadlineH)}`, isPrivate ? tr.create.privateMatch : tr.create.publicMatch].filter(Boolean).join(', ')}>
                <AngledBox cut="panel" gradient={[colors.accentFill, colors.accentFillDeep]} gradientAngle="diag" style={{ padding: space.lg, paddingRight: 26, gap: 6 }}>
                  <T v="kicker" color={colors.onAccent} style={{ fontSize: 12 }} numberOfLines={1}>
                    {[pitch.name.replace(' Halı Saha', ''), pitch.indoor ? tr.explore.indoorShort : tr.explore.outdoorShort, pitch.isPublic ? tr.create.publicShort : slot || asOwner ? tr.match.autoBooking : tr.create.byPhone].join(' · ')}
                  </T>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.md }}>
                    <View style={{ flex: 1 }}>
                      <T v="h1" color={colors.onAccent} style={{ fontSize: 32, lineHeight: 32 }} numberOfLines={1} adjustsFontSizeToFit>{formatDayTime(date)}</T>
                      <T v="h1" color={colors.onAccent} style={{ fontSize: 32, lineHeight: 32 }}>{`${FORMATS[fmt].toUpperCase()} · ${durationLabel}`}</T>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <T v="condensed" color={colors.onAccent} style={{ fontSize: 28, lineHeight: 30 }}>{freePitch ? tr.create.freePitchValue : formatTRY(Number.isFinite(priceKurus) ? seatPriceKurus(priceKurus, cap) : 0)}</T>
                      <T v="label" color={colors.onAccent} style={{ fontSize: 10, lineHeight: 12 }}>{tr.create.cardPerHead}</T>
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 2, marginTop: 4 }}>
                    <T v="condensed" color={colors.onAccent} style={{ fontSize: 13 }}>{tr.create.cardConfirm(threshold, cap)}</T>
                    {bench ? <T v="condensed" color={colors.onAccent} style={{ fontSize: 13 }}>{tr.create.benchN(bench)}</T> : null}
                    <T v="condensed" color={colors.onAccent} style={{ fontSize: 13 }}>{`${tr.create.deadline}: ${tr.create.deadlineValue(deadlineH)}`}</T>
                    <T v="condensed" color={colors.onAccent} style={{ fontSize: 13 }}>{isPrivate ? tr.create.privateMatch : tr.create.publicMatch}</T>
                  </View>
                </AngledBox>
              </View>
            </Stack>
            <Field sectionLabel label={tr.create.note} value={note} onChangeText={setNote} placeholder={tr.create.notePlaceholder}
              multiline maxLength={500} style={{ height: 110, paddingTop: 12, textAlignVertical: 'top' }} />
            <Stack gap={6}>
              <T v="kicker">{tr.create.media}</T>
              <T v="small">{tr.create.mediaHint}</T>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm, marginTop: 4 }}>
                {media.map((m, i) => (
                  <View key={m.uri} style={{ width: TILE, height: TILE }}>
                    {m.type === 'image' ? (
                      <Image source={{ uri: m.uri }} style={{ flex: 1, borderRadius: radii.md }} contentFit="cover" accessibilityIgnoresInvertColors />
                    ) : (
                      <View style={{ flex: 1, borderRadius: radii.md, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center', gap: 2 }}>
                        <Icon name="play" size={26} color={colors.gold} />
                        <T v="small" style={{ fontSize: 12 }}>{tr.create.mediaVideo}</T>
                      </View>
                    )}
                    <Pressable accessibilityRole="button" accessibilityLabel={tr.create.mediaRemove(i + 1)} hitSlop={10}
                      onPress={() => setMedia(media.filter((x) => x !== m))}
                      style={{ position: 'absolute', top: 4, right: 4, width: 24, height: 24, borderRadius: 12, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="x" size={14} color={colors.text} />
                    </Pressable>
                  </View>
                ))}
                {media.length < MAX_MEDIA ? (
                  <Pressable accessibilityRole="button" accessibilityLabel={tr.create.mediaAdd} onPress={pickMedia}
                    style={({ pressed }) => [{ width: TILE, height: TILE, borderRadius: radii.md, borderWidth: 1, borderStyle: 'dashed', borderColor: colors.line,
                      alignItems: 'center', justifyContent: 'center' }, pressed && { opacity: 0.8 }]}>
                    <Icon name="image" size={26} color={colors.gold} />
                  </Pressable>
                ) : null}
              </View>
              {mediaError ? <T v="smallBold" color={colors.danger}>{mediaError}</T> : null}
            </Stack>
            {!noCall ? (
              <Card highlight style={{ gap: space.sm, borderRadius: radii.lg }}>
                <T v="bodyBold" color={colors.accent}>{tr.create.confirmTitle}</T>
                <Checkbox checked={checked} onChange={setChecked} accessibilityLabel={tr.create.checkedPitch}>
                  <T v="body" style={{ fontSize: 14, lineHeight: 20 }}>{tr.create.checkedPitch}</T>
                </Checkbox>
              </Card>
            ) : null}
            {slot && kadroBende ? <InfoRow icon="check" color={colors.success}><T v="small">{tr.slots.kadroBendeNote}</T></InfoRow> : (
              <InfoRow icon="check" color={colors.success}><T v="small">{tr.match.confirmsAt(threshold)}</T></InfoRow>
            )}
            {slot && !kadroBende ? <T v="small" color={colors.gold}>{tr.slots.fillNote(formatDayTime(new Date(slot.startsAt.getTime() - fillHours * 3600e3)))}</T> : null}
            {!timeOk ? <T v="smallBold" color={colors.danger}>{slotTooSoon ? tr.create.errors.slot_too_soon : tr.create.errors.starts_too_soon}</T> : null}
            {error ? <T v="smallBold" color={colors.danger}>{error}</T> : null}
          </>
        ) : null}
      </Screen>
      <StickyBottomBar>
        {step < 2 ? <Button label={tr.create.next} onPress={() => setStep(step + 1)} /> : (
          <Button label={tr.create.publish} disabled={!canPublish} loading={busy} onPress={publish} />
        )}
      </StickyBottomBar>
      {picker ? (
        <Sheet onClose={() => setPicker(null)} label={tr.common.close} top={picker === 'deadline' ? 420 : picker === 'date' ? 150 : 220}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <T v="titleLg">{picker === 'date' ? tr.create.date : picker === 'time' ? tr.create.time : tr.create.deadline}</T>
            <IconButton icon="x" label={tr.common.close} onPress={() => setPicker(null)} />
          </View>
          {picker === 'date' ? (
            <Calendar value={day} maxDay={MAX_DAY} enabled={(d) => HOURS.some((h) => startsOk(d, h))} onPick={(d) => { setDay(d); setSlotId(undefined); setKadroBende(false); setPicker(null); }} />
          ) : (
            <ChipRow wrap>
              {picker === 'time'
                ? HOURS.filter((h) => startsOk(day, h)).map((h) => <Chip key={h} label={timeRange(h, duration)} selected={h === hour} onPress={() => { setHour(h); setPicker(null); }} />)
                : DEADLINES.map((h) => <Chip key={h} label={tr.create.deadlineValue(h)} selected={h === deadlineH} onPress={() => { setDeadlineH(h); setPicker(null); }} />)}
            </ChipRow>
          )}
        </Sheet>
      ) : null}
    </View>
  );
}
