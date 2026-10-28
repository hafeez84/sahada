import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Button, Card, Checkbox, Chip, ChipRow, Field, Header, NoticeBox, Screen, Segmented, Stack, T, Loading } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_CAPACITY, FORMAT_LABEL, formatDayLabel, formatTRY, type MatchFormat } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { importHours, useOwnerAction, useOwnerPitch, useOwnerWeek, type ImportedHour } from '@/lib/owner';
import { useCreateMatch } from '@/lib/queries';
import { OWNER_HOME } from '@/lib/mode';

const FORMATS: MatchFormat[] = ['5v5', '6v6', '7v7'];

/** A picked file as base64 (fetch + FileReader: no file-system module needed). */
async function fileBase64(uri: string): Promise<string> {
  const blob = await (await fetch(uri)).blob();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(',')[1] ?? '');
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

/**
 * Owner mode → Boş saatler → İçe aktar (10l): a photo of the paper schedule, an Excel/CSV file or
 * typed or spoken text (on-device speech recognition) → suggested empty hours (owner-import edge function). Nothing is saved until
 * the owner unticks the wrong ones and taps "Aç": as bookable hours (post_slots) or as owner-hosted
 * matches, one create_match per hour (the owner hosts without a seat).
 */
export default function OwnerImport() {
  const router = useRouter();
  const loc = useMyLocation();
  const { pitch } = useOwnerPitch(loc);
  const { data: week } = useOwnerWeek(pitch?.id);
  const action = useOwnerAction();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hours, setHours] = useState<ImportedHour[] | null>(null);
  const [off, setOff] = useState<Set<number>>(new Set());
  const [asMatch, setAsMatch] = useState(0);
  const [fmt, setFmt] = useState<MatchFormat>('7v7');
  const createMatch = useCreateMatch();
  const [creating, setCreating] = useState(false);
  const [listening, setListening] = useState(false);
  const speech = useRef<{ stop: () => void } | null>(null);
  useEffect(() => () => speech.current?.stop(), []);

  if (!pitch || !week) return <Loading />;
  const t = tr.ownerMode.import;
  const fallbackPrice = week.lastPriceKurus ?? 280000;

  const run = async (kind: 'image' | 'sheet' | 'text', data: string, mime?: string) => {
    setBusy(true); setError(null); setHours(null); setOff(new Set());
    try { setHours(await importHours({ pitchId: pitch.id, kind, data, mime })); }
    catch (e) { setError(t.errors[(e as Error).message] ?? t.errors.generic); }
    finally { setBusy(false); }
  };

  const photo = async (camera: boolean) => {
    let picked: ImagePicker.ImagePickerResult;
    if (camera) {
      try {
        if (!(await ImagePicker.requestCameraPermissionsAsync()).granted) { setError(t.cameraDenied); return; }
        picked = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
      } catch { setError(t.needsUpdateCamera); return; }
    } else picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (picked.canceled) return;
    const small = await ImageManipulator.manipulateAsync(picked.assets[0].uri, [{ resize: { width: 1600 } }],
      { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG, base64: true });
    if (small.base64) run('image', small.base64, 'image/jpeg');
  };

  const sheet = async () => {
    // Loaded on demand: builds made before 10l don't have the native module yet.
    const picker = await import('expo-document-picker').catch(() => null);
    if (!picker) { setError(t.needsUpdate); return; }
    const res = await picker.getDocumentAsync({ copyToCacheDirectory: true,
      type: ['text/csv', 'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'] })
      .catch(() => null);
    if (!res || res.canceled) { if (!res) setError(t.needsUpdate); return; }
    run('sheet', await fileBase64(res.assets[0].uri));
  };

  // Speech → text on the phone (tr-TR), shown live in the text box and read when the owner stops.
  // Loaded on demand like the document picker: builds made before the mic button lack the module.
  const voice = async () => {
    if (speech.current) { speech.current.stop(); return; }
    const mod = await import('expo-speech-recognition').then((m) => m.ExpoSpeechRecognitionModule).catch(() => null);
    if (!mod) { setError(t.needsUpdateVoice); return; }
    if (!(await mod.requestPermissionsAsync().catch(() => ({ granted: false }))).granted) { setError(t.micDenied); return; }
    let said = '';
    const subs = [
      mod.addListener('result', (e) => { said = e.results[0]?.transcript ?? said; setText(said); }),
      mod.addListener('error', (e) => { if (e.error !== 'no-speech') setError(t.errors.generic); }),
      mod.addListener('end', () => {
        subs.forEach((x) => x.remove());
        speech.current = null; setListening(false);
        if (said.trim().length >= 3) run('text', said.trim());
      }),
    ];
    speech.current = { stop: () => mod.stop() };
    setError(null); setText(''); setListening(true);
    mod.start({ lang: 'tr-TR', interimResults: true, continuous: true });
  };

  const chosen = (hours ?? []).filter((_, i) => !off.has(i));
  const open = () => action.mutate({ kind: 'post', pitchId: pitch.id,
    items: chosen.map((h) => ({ field: h.field, startsAt: h.startsAt, priceKurus: h.priceKurus ?? fallbackPrice })) },
  { onSuccess: () => router.back(), onError: (e) => setError(tr.ownerMode.errors[e.message] ?? tr.ownerMode.errors.generic) });

  // One create_match per hour; the server checks each (field clash, posted hour, limits). Failed hours stay listed.
  const openMatches = async () => {
    setCreating(true); setError(null);
    const failed: ImportedHour[] = [];
    let why = '';
    for (const h of chosen) {
      try {
        await createMatch.mutateAsync({ pitchId: pitch.id, startsAt: h.startsAt, format: fmt, pitchPriceKurus: h.priceKurus ?? fallbackPrice,
          minPlayers: FORMAT_CAPACITY[fmt] - 2, asOwner: true, fieldLabel: h.field });
      } catch (e) { failed.push(h); why = tr.create.errors[(e as Error).message as keyof typeof tr.create.errors] ?? ''; }
    }
    setCreating(false);
    if (!failed.length) { router.replace(OWNER_HOME); return; }
    setHours(failed); setOff(new Set());
    setError(t.matchesFailed(chosen.length - failed.length, failed.length, why));
  };

  return (
    <Screen style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={t.title} />
      <T v="small">{t.intro}</T>
      <NoticeBox icon="lock" tone="dashed">{t.privacy}</NoticeBox>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button small icon="camera" label={t.camera} disabled={busy} onPress={() => photo(true)} style={{ flex: 1 }} />
        <Button small variant="secondary" icon="image" label={t.photo} disabled={busy} onPress={() => photo(false)} style={{ flex: 1 }} />
      </View>
      <Button small variant="secondary" icon="doc" label={t.sheet} disabled={busy} onPress={sheet} />
      <Stack gap={6}>
        <Field sectionLabel label={t.text} value={text} onChangeText={setText} placeholder={t.textPlaceholder}
          multiline maxLength={2000} style={{ height: 100, paddingTop: 12, textAlignVertical: 'top' }} />
        <T v="small">{listening ? t.listening : t.textHint}</T>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <Button small variant={listening ? 'primary' : 'secondary'} icon="mic" label={listening ? t.voiceStop : t.voice}
            disabled={busy} onPress={voice} style={{ flex: 1 }} />
          <Button small variant="secondary" label={t.read} disabled={busy || listening || text.trim().length < 3}
            onPress={() => run('text', text.trim())} style={{ flex: 1 }} />
        </View>
      </Stack>
      {busy ? <T v="bodySemi" color={colors.gold}>{t.reading}</T> : null}
      {error ? <T v="smallBold" color={colors.danger}>{error}</T> : null}
      {hours ? (
        <Card style={{ gap: space.sm }}>
          <T v="bodySemi">{hours.length ? t.found(hours.length) : t.none}</T>
          {hours.map((h, i) => (
            <Checkbox key={i} checked={!off.has(i)} accessibilityLabel={`${formatDayLabel(h.startsAt)} ${h.start} ${h.field}`}
              onChange={() => { const n = new Set(off); if (n.has(i)) n.delete(i); else n.add(i); setOff(n); }}>
              <T v="body">{`${formatDayLabel(h.startsAt)} · ${h.start} · ${h.field} · ${formatTRY(h.priceKurus ?? fallbackPrice)}`}</T>
            </Checkbox>
          ))}
          {chosen.length ? (
            <Stack gap={space.sm}>
              <Segmented items={t.asWhat} value={asMatch} onChange={setAsMatch} />
              <T v="small">{asMatch ? t.asMatchNote : t.asHoursNote}</T>
              {asMatch ? (
                <>
                  <ChipRow>{FORMATS.map((f) => <Chip key={f} label={FORMAT_LABEL[f]} selected={f === fmt} onPress={() => setFmt(f)} />)}</ChipRow>
                  <Button label={t.openMatches(chosen.length)} loading={creating} disabled={creating} onPress={openMatches} />
                </>
              ) : <Button label={tr.ownerMode.open(chosen.length)} loading={action.isPending} onPress={open} />}
            </Stack>
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}
