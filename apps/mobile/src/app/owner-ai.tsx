import { useEffect, useRef, useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { AudioQuality, IOSOutputFormat, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState, type RecordingOptions } from 'expo-audio';
import { AngledBox, Button, Card, Checkbox, Chip, ChipRow, Field, GoalLoader, Header, Icon, IconButton, Input, OwnerNoPitch, OwnerPendingBanner, Screen, Sheet, Stack, StickyBottomBar, T, Loading, type IconName } from '@/components';
import { colors, fonts, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_CAPACITY, FORMAT_LABEL, formatDayChip, formatDayLabel, formatTime, formatTRY, istanbulDateAt, seatPriceKurus, dayOffsetOf, upperTR, type MatchFormat } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { aiMatches, ownerError, setOwnerFlash, useOwnerPitch, useOwnerWeek, type AiInput, type OwnerWeek, type ProposedMatch } from '@/lib/owner';
import { useCreateMatch } from '@/lib/queries';
import { OWNER_HOME } from '@/lib/mode';

const FORMATS: MatchFormat[] = ['5v5', '6v6', '7v7'];
const HOURS = Array.from({ length: 16 }, (_, i) => i + 8); // 08:00–23:00
const LEAD_MS = 3 * 3600_000; // create_match refuses a start inside the join deadline (3 h)
const MAX_MS = 60_000;
// WAV on iOS (every audio model reads it); Android can't write WAV, so AAC in .m4a.
const REC: RecordingOptions = {
  extension: '.wav', sampleRate: 16000, numberOfChannels: 1, bitRate: 256000, isMeteringEnabled: true,
  ios: { extension: '.wav', outputFormat: IOSOutputFormat.LINEARPCM, audioQuality: AudioQuality.MEDIUM, linearPCMBitDepth: 16, linearPCMIsBigEndian: false, linearPCMIsFloat: false },
  android: { extension: '.m4a', outputFormat: 'mpeg4', audioEncoder: 'aac' },
  web: {},
};

type Item = ProposedMatch & { on: boolean };
type Defaults = { format: MatchFormat; priceKurus: number };

/** A picked or recorded file as base64 (fetch + FileReader: no file-system module needed). */
async function fileBase64(uri: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

/** Why a suggestion can't open as it is: a match on that field and hour (or twice in the list), or too soon. */
function problem(items: ProposedMatch[], i: number, week: OwnerWeek): string | null {
  const m = items[i];
  const start = m.startsAt.getTime();
  if (start < Date.now() + LEAD_MS) return tr.ownerMode.ai.tooSoon;
  const clash = week.matches.some((x) => x.field === m.field && x.startsAt.getTime() < start + 3600_000 && x.endsAt.getTime() > start)
    || items.slice(0, i).some((x) => x.field === m.field && x.startsAt.getTime() === start);
  return clash ? tr.ownerMode.ai.clashNote : null;
}

/**
 * Owner mode → centre "AI ile maç kur" (10n): the owner says, photographs, uploads or types their
 * schedule; the AI (owner-import) suggests matches; the owner fixes them (tap one, or say/type a
 * correction) and opens the ticked ones: one create_match each, owner-hosted, no seat. While the claim
 * is pending they are drafts that go live on approval. "Elle kur" is the manual form.
 */
export default function OwnerAi() {
  const router = useRouter();
  const loc = useMyLocation();
  const { pitch, pending, loading, isError, refetch } = useOwnerPitch(loc);
  const { data: week, isError: weekError, refetch: refetchWeek } = useOwnerWeek(pitch?.id);
  const createMatch = useCreateMatch();
  const recorder = useAudioRecorder(REC);
  const rec = useAudioRecorderState(recorder, 200);
  const [phase, setPhase] = useState<'idle' | 'listening' | 'reading' | 'result'>('idle');
  const [fixing, setFixing] = useState(false);
  const [levels, setLevels] = useState<number[]>([]);
  const [text, setText] = useState('');
  const [fix, setFix] = useState('');
  const [heard, setHeard] = useState<string | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [defaults, setDefaults] = useState<Defaults>();
  const [editing, setEditing] = useState<number | 'defaults' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  // Shown with "Ayarları aç" when the microphone or camera was refused.
  const [denied, setDenied] = useState(false);
  // Bumped by "Vazgeç" while the AI reads: the answer that comes back late is dropped.
  const askId = useRef(0);
  const t = tr.ownerMode.ai;

  // The level bars follow the microphone; a minute is the most one recording takes.
  useEffect(() => {
    if (phase !== 'listening') return;
    if (rec.metering != null) setLevels((l) => [...l.slice(-20), Math.max(0, Math.min(1, (rec.metering! + 50) / 50))]);
    if (rec.durationMillis >= MAX_MS) void stopListening();
  }, [rec.durationMillis]);

  if (!loading && !isError && !pitch) return <OwnerNoPitch />;
  if (!pitch || !week) return <Loading error={isError || weekError} onRetry={() => { refetch(); refetchWeek(); }} />;
  const d: Defaults = defaults ?? { format: '7v7', priceKurus: week.lastPriceKurus ?? 280000 };
  const resolved = (m: ProposedMatch) => ({ ...m, format: m.format ?? d.format, priceKurus: m.priceKurus ?? d.priceKurus });

  const fail = (text: string, permission = false) => { setError(text); setDenied(permission); };
  const ask = async (input: AiInput, correction: boolean) => {
    const id = ++askId.current;
    setPhase('reading'); fail('');
    try {
      const out = await aiMatches(pitch.id, input, correction ? items : undefined);
      if (id !== askId.current) return;
      setHeard(out.heard);
      setItems(out.matches.map((m, i, all) => ({ ...m, on: !problem(all, i, week) })));
      setFix('');
      setPhase('result');
    } catch (e) {
      if (id !== askId.current) return;
      fail(t.errors[(e as Error).message] ?? t.errors.generic);
      setPhase(correction ? 'result' : 'idle');
    }
  };
  const stopReading = () => { askId.current++; setPhase(items.length ? 'result' : 'idle'); };

  const startListening = async (correction: boolean) => {
    fail('');
    try {
      if (!(await requestRecordingPermissionsAsync()).granted) { fail(t.micDenied, true); return; }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
    } catch { fail(t.micFailed); return; }
    setFixing(correction); setLevels([]); setPhase('listening');
  };
  const stopListening = async (send = true) => {
    if (phase !== 'listening') return;
    setPhase('reading'); // also stops the 1-minute check from firing twice
    const back = fixing || items.length ? 'result' : 'idle';
    let data: string;
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      if (!send || !recorder.uri) { setPhase(back); return; }
      data = await fileBase64(recorder.uri);
    } catch {
      // Never leave the reading view hanging on a failed stop or read.
      fail(t.micFailed); setPhase(back); return;
    }
    ask({ kind: 'audio', data, mime: Platform.OS === 'ios' ? 'audio/wav' : 'audio/m4a' }, fixing);
  };

  const photo = async (camera: boolean) => {
    fail('');
    let small: ImageManipulator.ImageResult;
    try {
      let picked: ImagePicker.ImagePickerResult;
      if (camera) {
        if (!(await ImagePicker.requestCameraPermissionsAsync()).granted) { fail(t.cameraDenied, true); return; }
        picked = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
      } else picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
      if (picked.canceled) return;
      small = await ImageManipulator.manipulateAsync(picked.assets[0].uri, [{ resize: { width: 1600 } }],
        { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true });
    } catch { fail(t.fileFailed); return; }
    if (small.base64) ask({ kind: 'image', data: small.base64, mime: 'image/jpeg' }, false);
    else fail(t.fileFailed);
  };
  const sheet = async () => {
    // Loaded on demand: builds made before 10l don't have the native module.
    const picker = await import('expo-document-picker').catch(() => null);
    const res = picker ? await picker.getDocumentAsync({ copyToCacheDirectory: true,
      type: ['text/csv', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'] }).catch(() => null) : null;
    fail('');
    if (!res) { fail(t.needsUpdate); return; }
    if (res.canceled) return;
    const data = await fileBase64(res.assets[0].uri).catch(() => null);
    if (data) ask({ kind: 'sheet', data }, false);
    else fail(t.fileFailed);
  };

  // One create_match per ticked match; the server checks each. Failed ones stay listed with the reason.
  const chosen = items.filter((m) => m.on);
  const open = async () => {
    setCreating(true); fail('');
    const failed: Item[] = [];
    let why = '';
    for (const m of chosen.map(resolved)) {
      try {
        await createMatch.mutateAsync({ pitchId: pitch.id, startsAt: m.startsAt, format: m.format, pitchPriceKurus: m.priceKurus,
          minPlayers: FORMAT_CAPACITY[m.format] - 2, asOwner: true, fieldLabel: m.field });
      } catch (e) { failed.push({ ...m, on: true }); why = ownerError((e as Error).message); }
    }
    setCreating(false);
    const ok = chosen.length - failed.length;
    if (ok) setOwnerFlash(pending ? tr.ownerMode.flash.prepared(ok) : tr.ownerMode.flash.opened(ok));
    if (!failed.length) { router.replace(OWNER_HOME); return; }
    setItems(failed);
    fail(t.failed(ok, failed.length, why, pending));
  };

  if (phase === 'listening') {
    const secs = Math.floor(rec.durationMillis / 1000);
    return (
      <Screen scroll={false} style={{ gap: 14 }}>
        <Header onBack={() => stopListening(false)} backIcon="x" backLabel={t.cancel} />
        <T v="h1">{t.title}</T>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18 }}>
          <T v="condensed" color={colors.gold} style={{ fontSize: 48, lineHeight: 52 }}>{`${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`}</T>
          <View style={styles.ring}>
            <BigButton icon="stop" label={t.stop} onPress={() => stopListening()} />
          </View>
          <View style={styles.bars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            {Array.from({ length: 21 }, (_, i) => <View key={i} style={[styles.bar, { height: 6 + 38 * (levels[levels.length - 21 + i] ?? 0) }]} />)}
          </View>
          <T v="condensed" style={{ fontSize: 22, lineHeight: 26 }}>{upperTR(t.listening)}</T>
          <T v="muted" style={{ textAlign: 'center', paddingHorizontal: space.xl }}>{t.listeningHint}</T>
        </View>
        <Button variant="ghost" small label={t.cancel} onPress={() => stopListening(false)} />
      </Screen>
    );
  }

  if (phase === 'reading') {
    return (
      <Screen scroll={false} style={{ alignItems: 'center', justifyContent: 'center', gap: space.lg }}>
        <GoalLoader />
        <T v="bodySemi" color={colors.gold}>{t.reading}</T>
        <Button variant="ghost" small label={t.cancel} onPress={stopReading} />
      </Screen>
    );
  }

  if (phase === 'result') {
    const editItem = typeof editing === 'number' ? items[editing] : null;
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Screen bottomSpace={130} style={{ gap: 14 }}>
          <Header onBack={() => { if (creating) return; setPhase('idle'); setItems([]); setHeard(null); fail(''); }} backLabel={tr.common.back} />
          <T v="h1">{t.title}</T>
          {heard ? (
            <Card style={{ flexDirection: 'row', gap: space.sm }}>
              <Icon name="mic" size={18} color={colors.textMuted} />
              <T v="muted" style={{ flex: 1, fontStyle: 'italic' }}>{`“${heard}”`}</T>
            </Card>
          ) : null}
          <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
            <T v="kicker" style={{ flex: 1 }}>{items.length ? t.ready(items.length) : ''}</T>
            {items.length ? <T v="small">{t.tapToFix}</T> : null}
          </View>
          {items.length === 0 ? <T v="muted">{t.none}</T> : items.map((m, i) => {
            const r = resolved(m);
            const why = problem(items, i, week);
            const title = `${formatDayLabel(r.startsAt)} · ${formatTime(r.startsAt)}`;
            return (
              <Card key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingVertical: space.xs, borderColor: why ? colors.danger : colors.line }}>
                <View style={{ flex: 1 }}>
                  <Checkbox checked={m.on} accessibilityLabel={title}
                    onChange={() => setItems(items.map((x, j) => (j === i ? { ...x, on: !x.on } : x)))}>
                    <View style={{ flex: 1 }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                        <T v="condensed" color={m.on ? colors.text : colors.textMuted} style={{ fontSize: 19, lineHeight: 22 }}>{title}</T>
                        {why === t.clashNote ? <T v="tab" color={colors.danger}>{upperTR(t.clash)}</T> : null}
                      </View>
                      <T v="small">{why ?? [r.field, FORMAT_LABEL[r.format], formatTRY(r.priceKurus), t.perSeat(formatTRY(seatPriceKurus(r.priceKurus, FORMAT_CAPACITY[r.format])))].join(' · ')}</T>
                    </View>
                  </Checkbox>
                </View>
                <IconButton icon="pencil" label={t.edit.a11y(title)} onPress={() => setEditing(i)} />
              </Card>
            );
          })}
          <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-end' }}>
            <IconButton icon="mic" label={t.fix} onPress={() => startListening(true)} />
            <View style={{ flex: 1 }}>
              <Field label={t.fixLabel} value={fix} onChangeText={setFix} placeholder={t.fixPlaceholder} returnKeyType="send"
                onSubmitEditing={() => fix.trim().length > 2 && ask({ kind: 'text', data: fix.trim() }, true)} />
            </View>
            <IconButton icon="send" label={t.send} disabled={fix.trim().length < 3} onPress={() => ask({ kind: 'text', data: fix.trim() }, true)} />
          </View>
          {pending ? <OwnerPendingBanner note={tr.ownerMode.create.draftNote} /> : null}
          {error ? <T v="smallBold" color={colors.danger}>{error}</T> : null}
          {denied ? <Button small variant="secondary" label={t.openSettings} onPress={() => Linking.openSettings()} /> : null}
        </Screen>
        {chosen.length ? (
          <StickyBottomBar>
            <Button variant="gold" label={pending ? t.openDraft(chosen.length) : t.open(chosen.length)} loading={creating} disabled={creating} onPress={open} />
          </StickyBottomBar>
        ) : null}
        {editItem ? (
          <EditSheet week={week} value={resolved(editItem)} onClose={() => setEditing(null)}
            onSave={(v) => { setItems(items.map((x, j) => (j === editing ? { ...v, on: true } : x))); setEditing(null); }}
            onRemove={() => { setItems(items.filter((_, j) => j !== editing)); setEditing(null); }} />
        ) : null}
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen style={{ gap: 14 }}>
        <Header onBack={() => router.back()} backIcon="x" backLabel={tr.common.close}
          right={<T v="bodyBold" color={colors.textMuted} style={{ textDecorationLine: 'underline', paddingVertical: space.md }}
            accessibilityRole="button" onPress={() => router.replace('/owner-create')}>{t.manual}</T>} />
        <T v="kicker" color={colors.gold}>{upperTR(pitch.name)}</T>
        <T v="h1">{t.title}</T>
        <T v="muted">{t.intro}</T>
        <View style={{ alignItems: 'center', gap: space.md, marginTop: space.md }}>
          <BigButton icon="mic" label={t.talk} onPress={() => startListening(false)} />
          <T v="condensed" style={{ fontSize: 22, lineHeight: 26 }}>{upperTR(t.talk)}</T>
        </View>
        <Card style={{ gap: 4 }}>
          <T v="kicker">{t.example}</T>
          <T v="body">{t.exampleText}</T>
        </Card>
        <T v="kicker">{t.or}</T>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Source icon="camera" label={t.camera} onPress={() => photo(true)} />
          <Source icon="image" label={t.gallery} onPress={() => photo(false)} />
          <Source icon="doc" label={t.sheet} onPress={sheet} />
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <Field label={t.write} value={text} onChangeText={setText} placeholder={t.writePlaceholder} maxLength={2000} returnKeyType="send"
              onSubmitEditing={() => text.trim().length > 2 && ask({ kind: 'text', data: text.trim() }, false)} />
          </View>
          <IconButton icon="send" label={t.send} disabled={text.trim().length < 3} onPress={() => ask({ kind: 'text', data: text.trim() }, false)} />
        </View>
        {error ? <T v="smallBold" color={colors.danger}>{error}</T> : null}
        {denied ? <Button small variant="secondary" label={t.openSettings} onPress={() => Linking.openSettings()} /> : null}
        <View style={styles.defaults}>
          <T v="small" style={{ flex: 1 }}>
            {`${t.defaults} `}
            <T v="smallBold">{[week.fields[0], FORMAT_LABEL[d.format], formatTRY(d.priceKurus), t.minPlayers(FORMAT_CAPACITY[d.format] - 2)].join(' · ')}</T>
          </T>
          <T v="smallBold" color={colors.gold} accessibilityRole="button" onPress={() => setEditing('defaults')} style={{ paddingVertical: space.md }}>{t.change}</T>
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
          <Icon name="lock" size={14} color={colors.textMuted} />
          <T v="small" style={{ flex: 1 }}>{t.privacy}</T>
        </View>
      </Screen>
      {editing === 'defaults' ? (
        <EditSheet week={week} defaults value={{ field: week.fields[0], startsAt: new Date(), ...d }} onClose={() => setEditing(null)}
          onSave={(v) => { setDefaults({ format: v.format ?? d.format, priceKurus: v.priceKurus ?? d.priceKurus }); setEditing(null); }} />
      ) : null}
    </View>
  );
}

/** The big gold hexagon: "Dokun ve söyle", and the stop button while listening. */
function BigButton({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => pressed && { transform: [{ scale: 0.96 }] }}>
      <AngledBox cut="hex" gradient={[colors.cardGoldA, colors.cardGoldB]} gradientAngle="diag" style={styles.big}>
        <Icon name={icon} size={48} color={colors.onAccent} strokeWidth={2.2} />
      </AngledBox>
    </Pressable>
  );
}

function Source({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <View style={{ flex: 1 }}>
      <Card onPress={onPress} accessibilityLabel={label} style={{ alignItems: 'center', gap: 4, paddingVertical: space.md, paddingHorizontal: space.xs }}>
        <Icon name={icon} size={22} color={colors.text} />
        <T v="smallBold" numberOfLines={1}>{label}</T>
      </Card>
    </View>
  );
}

/** Fix one suggestion (field, day, hour, format, price) or remove it; with `defaults`, only format and price. */
function EditSheet({ week, value, defaults, onClose, onSave, onRemove }: {
  week: OwnerWeek; value: ProposedMatch & { format: MatchFormat; priceKurus: number }; defaults?: boolean;
  onClose: () => void; onSave: (v: ProposedMatch) => void; onRemove?: () => void;
}) {
  const t = tr.ownerMode.ai;
  const [field, setField] = useState(value.field);
  const [day, setDay] = useState(Math.max(0, dayOffsetOf(value.startsAt)));
  const [hour, setHour] = useState(Number(formatTime(value.startsAt).slice(0, 2)));
  const [fmt, setFmt] = useState(value.format);
  const [price, setPrice] = useState(String(value.priceKurus / 100));
  const priceKurus = Math.round(Number(price.replace(',', '.')) * 100);
  return (
    <Sheet onClose={onClose} top={defaults ? 360 : 90}>
      <ScrollView contentContainerStyle={{ gap: 14, paddingBottom: space.xl }} keyboardShouldPersistTaps="handled">
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <T v="h1Sm" style={{ flex: 1 }}>{defaults ? t.edit.defaults : t.edit.title}</T>
          {onRemove ? <Button small variant="ghost" icon="trash" label={t.edit.remove} onPress={onRemove} /> : null}
        </View>
        {!defaults && week.fields.length > 1 ? (
          <Stack gap={6}>
            <T v="kicker">{tr.ownerMode.create.field}</T>
            <ChipRow wrap>{week.fields.map((f) => <Chip key={f} label={f} selected={f === field} onPress={() => setField(f)} />)}</ChipRow>
          </Stack>
        ) : null}
        {!defaults ? (
          <>
            <Stack gap={6}>
              <T v="kicker">{tr.ownerMode.create.day}</T>
              {/* The week the clash check (owner_week) covers; create_match still checks any day. */}
              <ChipRow>{[0, 1, 2, 3, 4, 5, 6].map((x) => {
                const c = formatDayChip(x);
                return <Chip key={x} label={x === 0 ? c.day : `${c.day} ${c.date}`} selected={x === day} onPress={() => setDay(x)} />;
              })}</ChipRow>
            </Stack>
            <Stack gap={6}>
              <T v="kicker">{tr.ownerMode.create.hour}</T>
              <ChipRow wrap>{HOURS.map((h) => <Chip key={h} label={`${String(h).padStart(2, '0')}:00`} selected={h === hour} onPress={() => setHour(h)} />)}</ChipRow>
            </Stack>
          </>
        ) : null}
        <Stack gap={6}>
          <T v="kicker">{tr.ownerMode.create.format}</T>
          <ChipRow>{FORMATS.map((x) => <Chip key={x} label={FORMAT_LABEL[x]} selected={x === fmt} onPress={() => setFmt(x)} />)}</ChipRow>
        </Stack>
        <Stack gap={6}>
          <T v="kicker">{tr.ownerMode.create.price}</T>
          <Input accessibilityLabel={tr.ownerMode.create.price} value={price} onChangeText={setPrice} keyboardType="number-pad"
            selectionColor={colors.accent} style={{ fontFamily: fonts.bodyBold, fontSize: 18, color: colors.text, padding: 0 }} />
          {priceKurus > 0 ? <T v="small">{tr.ownerMode.create.perSeat(formatTRY(seatPriceKurus(priceKurus, FORMAT_CAPACITY[fmt])))}</T> : null}
        </Stack>
        <Button variant="gold" label={t.edit.save} disabled={!(priceKurus > 0)}
          onPress={() => onSave({ field, startsAt: istanbulDateAt(day, hour), format: fmt, priceKurus })} />
      </ScrollView>
    </Sheet>
  );
}

const styles = themed(() => StyleSheet.create({
  big: { width: 132, height: 132, alignItems: 'center', justifyContent: 'center' },
  ring: { width: 220, height: 220, borderRadius: 110, borderWidth: 1.5, borderColor: colors.line, alignItems: 'center', justifyContent: 'center' },
  bars: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 44 },
  bar: { width: 5, backgroundColor: colors.gold },
  defaults: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderTopWidth: 1, borderTopColor: colors.line, paddingTop: space.xs },
}));
