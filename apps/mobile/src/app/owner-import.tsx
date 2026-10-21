import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { Button, Card, Checkbox, Field, Header, NoticeBox, Screen, Stack, T, Loading } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayLabel, formatTRY } from '@/lib/format';
import { useMyLocation } from '@/lib/location';
import { importHours, useOwnerAction, useOwnerPitch, useOwnerWeek, type ImportedHour } from '@/lib/owner';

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
 * typed/dictated text → suggested empty hours (owner-import edge function). Nothing is saved until
 * the owner unticks the wrong ones and taps "Aç" (post_slots).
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

  if (!pitch || !week) return <Loading />;
  const t = tr.ownerMode.import;
  const fallbackPrice = week.lastPriceKurus ?? 280000;

  const run = async (kind: 'image' | 'sheet' | 'text', data: string, mime?: string) => {
    setBusy(true); setError(null); setHours(null); setOff(new Set());
    try { setHours(await importHours({ pitchId: pitch.id, kind, data, mime })); }
    catch (e) { setError(t.errors[(e as Error).message] ?? t.errors.generic); }
    finally { setBusy(false); }
  };

  const photo = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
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

  const chosen = (hours ?? []).filter((_, i) => !off.has(i));
  const open = () => action.mutate({ kind: 'post', pitchId: pitch.id,
    items: chosen.map((h) => ({ field: h.field, startsAt: h.startsAt, priceKurus: h.priceKurus ?? fallbackPrice })) },
  { onSuccess: () => router.back(), onError: (e) => setError(tr.ownerMode.errors[e.message] ?? tr.ownerMode.errors.generic) });

  return (
    <Screen style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={t.title} />
      <T v="small">{t.intro}</T>
      <NoticeBox icon="lock" tone="dashed">{t.privacy}</NoticeBox>
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <Button small icon="image" label={t.photo} disabled={busy} onPress={photo} style={{ flex: 1 }} />
        <Button small variant="secondary" icon="doc" label={t.sheet} disabled={busy} onPress={sheet} style={{ flex: 1 }} />
      </View>
      <Stack gap={6}>
        <Field sectionLabel label={t.text} value={text} onChangeText={setText} placeholder={t.textPlaceholder}
          multiline maxLength={2000} style={{ height: 100, paddingTop: 12, textAlignVertical: 'top' }} />
        <T v="small">{t.textHint}</T>
        <Button small variant="secondary" label={t.read} disabled={busy || text.trim().length < 3} onPress={() => run('text', text.trim())} />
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
          {chosen.length ? <Button label={tr.ownerMode.open(chosen.length)} loading={action.isPending} onPress={open} /> : null}
        </Card>
      ) : null}
    </Screen>
  );
}
