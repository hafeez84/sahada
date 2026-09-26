import { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, Field, Header, Screen, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatCountdown, formatDayTime, formatTime, formatTRY } from '@/lib/format';
import { confirmedCount, findMatch } from '@/lib/mock';

export default function BookingWindow() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const m = findMatch(id);
  const [name, setName] = useState('');
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);
  const deadline = m.bookingDeadline ?? new Date(now + 107 * 60000);
  const short = m.pitch.name.replace(' Halı Saha', '');
  const count = confirmedCount(m);

  // Phase 5: confirm_booking(match_id, booked_name)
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
      <Button icon="phone" label={tr.booking.call(short)} onPress={() => Linking.openURL(`tel:${m.pitch.phone}`)} />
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
      <Button variant="light" label={tr.booking.done} onPress={() => router.replace(`/match/${m.id}/manage`)} />
      <T v="bodySemi" style={{ fontSize: 14, textAlign: 'center', textDecorationLine: 'underline' }} accessibilityRole="button" onPress={() => router.push('/create')}>{tr.booking.newTime}</T>
      <T v="small" style={{ textAlign: 'center', fontSize: 12, marginBottom: space.lg }}>{tr.booking.cashNote(m.capacity, formatTRY(m.seatPriceKurus))}</T>
    </Screen>
  );
}
