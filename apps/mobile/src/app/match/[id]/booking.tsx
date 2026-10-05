import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, Field, Header, Screen, T, Loading } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatCountdown, formatDayTime, formatTime, formatTRY } from '@/lib/format';
import { confirmedCount } from '@/lib/mock';
import { useMyLocation } from '@/lib/location';
import { useConfirmBooking, useMatch, useSuggestPitchPhone } from '@/lib/queries';
import { toE164 } from '@/lib/supabase';

export default function BookingWindow() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loc = useMyLocation();
  const { data: m, isError, refetch } = useMatch(id, loc);
  const confirmBooking = useConfirmBooking();
  const [name, setName] = useState('');
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState<string | null>(null);
  const [fixPhone, setFixPhone] = useState(false);
  const [newPhone, setNewPhone] = useState('');
  const suggestPhone = useSuggestPitchPhone();
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  if (!m) return <Loading error={isError} onRetry={refetch} />;

  const deadline = m.bookingDeadline ?? new Date(now);
  const short = m.pitch.name.replace(' Halı Saha', '');
  const count = confirmedCount(m);

  const confirm = () => {
    setError(null);
    confirmBooking.mutate(
      { matchId: m.id, bookedName: name },
      {
        onSuccess: () => router.replace(`/match/${m.id}/manage`),
        onError: (err: Error) => {
          const key = err.message as keyof typeof tr.booking.errors;
          setError(tr.booking.errors[key] ?? tr.booking.errors.generic);
        },
      },
    );
  };

  return (
    <Screen style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.booking.organizer} />
      <View style={{ gap: 4 }}>
        <T v="hero" color={colors.accent} style={{ fontSize: 56, lineHeight: 58 }}>{tr.booking.full(count, m.capacity)}</T>
        <T v="title">{short} · {formatDayTime(m.startsAt)}</T>
        <T v="muted" style={{ fontSize: 14 }}>{tr.booking.callNow}</T>
      </View>
      <Card style={{ gap: 4 }}>
        <T v="label">{tr.booking.timeLeft}</T>
        <T v="countdown">{formatCountdown(deadline.getTime() - now)}</T>
        <T v="small">{tr.booking.timeoutNote}</T>
      </Card>
      {m.pitch.phone ? (
        <>
          <Button icon="phone" label={tr.booking.call(short)} onPress={() => Linking.openURL(`tel:${m.pitch.phone}`)} />
          {!fixPhone ? (
            <T v="bodySemi" color={colors.accent} style={{ fontSize: 14, textAlign: 'center' }} accessibilityRole="button" onPress={() => setFixPhone(true)}>{tr.booking.wrongPhone}</T>
          ) : null}
        </>
      ) : (
        <T v="small" style={{ fontSize: 14 }}>{tr.booking.noPhone}</T>
      )}
      {fixPhone || !m.pitch.phone ? (
        <View style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-end' }}>
          <View style={{ flex: 1 }}>
            <Field label={tr.booking.phoneLabel} value={newPhone} onChangeText={setNewPhone} placeholder={tr.auth.phonePlaceholder} keyboardType="phone-pad" maxLength={13} />
          </View>
          <Button small label={tr.booking.phoneSave} loading={suggestPhone.isPending}
            disabled={newPhone.replace(/\D/g, '').length !== 10}
            onPress={() => suggestPhone.mutate(
              { matchId: m.id, phone: `+${toE164(newPhone)}` },
              { onSuccess: () => { setFixPhone(false); setNewPhone(''); } },
            )} />
        </View>
      ) : null}
      {suggestPhone.isSuccess ? <T v="smallBold" color={colors.success}>{tr.booking.phoneSaved}</T> : null}
      {suggestPhone.isError ? <T v="smallBold" color={colors.accent}>{tr.booking.phoneFailed}</T> : null}
      <View style={{ gap: 10 }}>
        {tr.booking.steps(`${formatDayTime(m.startsAt).split(' ')[0]} ${formatTime(m.startsAt)}`).map((s, i) => (
          <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
              <T v="smallBold">{i + 1}</T>
            </View>
            <T v="body" style={{ fontSize: 14, flex: 1 }}>{s}</T>
          </View>
        ))}
      </View>
      <Field label={tr.booking.nameLabel} value={name} onChangeText={setName} placeholder={tr.booking.namePlaceholder} />
      {error ? <T v="smallBold" color={colors.accent}>{error}</T> : null}
      <Button variant="light" label={tr.booking.done} loading={confirmBooking.isPending} disabled={!name.trim()} onPress={confirm} />
      <T v="bodySemi" style={{ fontSize: 14, textAlign: 'center', textDecorationLine: 'underline' }} accessibilityRole="button" onPress={() => router.push(`/match/${m.id}/manage?changeTime=1`)}>{tr.booking.newTime}</T>
      {m.seatPriceKurus ? <T v="small" style={{ textAlign: 'center', fontSize: 12, marginBottom: space.lg }}>{tr.booking.cashNote(m.capacity, formatTRY(m.seatPriceKurus))}</T> : null}
    </Screen>
  );
}
