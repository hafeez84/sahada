import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Avatar, Card, Header, Icon, ProgressBar, Screen, StatusChip, T } from '@/components';
import { colors, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayTime, formatTRY, initials, publicName } from '@/lib/format';
import { findMatch, me } from '@/lib/mock';

export default function OrganizerManage() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const m = findMatch(id);
  const [now, setNow] = useState(Date.now());
  const [cash, setCash] = useState<Record<string, boolean>>(() => Object.fromEntries(m.participants.map((p) => [p.person.id, !!p.cashCollected])));
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t); }, []);

  // Phase 6: code comes from get_checkin_code(match_id) and rotates every 60 s.
  const bucket = Math.floor(now / 60000);
  const code = `sahada:${m.id}:${bucket.toString(16)}`;
  const secsLeft = 60 - Math.floor((now / 1000) % 60);
  const paid = Object.values(cash).filter(Boolean).length;
  const players = m.participants.slice(0, 4);

  return (
    <Screen style={{ gap: 12 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.manage.title} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <StatusChip label={tr.myMatches.confirmed} />
        <T v="bodySemi">{m.pitch.name.replace(' Halı Saha', '')} · {formatDayTime(m.startsAt)}</T>
      </View>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14 }}>
        <View style={{ padding: 6, borderRadius: radii.md, backgroundColor: colors.qrLight }}>
          <QRCode value={code} size={120} color={colors.qrDark} backgroundColor={colors.qrLight} />
        </View>
        <View style={{ flex: 1, gap: 6 }}>
          <T v="bodyBold" style={{ fontSize: 16 }}>{tr.manage.code}</T>
          <T v="small">{tr.manage.codeBody}</T>
          <T v="smallBold" color={colors.accent}>{tr.manage.refreshIn(`0:${String(secsLeft).padStart(2, '0')}`)}</T>
        </View>
      </Card>
      <Card style={{ gap: space.sm, paddingVertical: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <T v="bodyBold" style={{ fontSize: 14 }}>{tr.manage.pitchFee}</T>
          <T v="small" style={{ fontSize: 13 }}>{tr.manage.cashCount(paid, m.capacity, formatTRY(paid * m.seatPriceKurus), formatTRY(m.pitchPriceKurus))}</T>
        </View>
        <ProgressBar value={paid / m.capacity} color={colors.success} />
      </Card>
      <View>
        {players.map((p, i) => {
          const name = `${publicName(p.person.firstName, p.person.lastName)}${p.person.id === me.id || p.isOrganizer ? ` ${tr.manage.you}` : ''}`;
          const took = !!cash[p.person.id];
          return (
            <View key={p.person.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.divider }}>
              <Avatar text={initials(p.person.firstName, p.person.lastName)} size={34} tone={i} />
              <T v="bodySemi" style={{ flex: 1 }} numberOfLines={1}>{name}</T>
              {p.status === 'checked_in' ? <StatusChip label={tr.manage.arrived} /> : <T v="small">{tr.manage.waiting}</T>}
              <Pressable accessibilityRole="button" accessibilityState={{ selected: took }} onPress={() => setCash((c) => ({ ...c, [p.person.id]: !took }))}
                style={{ height: 32, paddingHorizontal: 10, borderRadius: 16, borderWidth: 1, borderColor: took ? colors.success : colors.borderStrong, justifyContent: 'center' }}>
                <T v="smallBold" color={took ? colors.success : colors.text} style={{ fontSize: 12 }}>{took ? tr.manage.cashTaken : tr.manage.takeCash}</T>
              </Pressable>
              {!p.isOrganizer && p.status !== 'checked_in' ? (
                <Pressable accessibilityRole="button" accessibilityLabel={tr.manage.options(name)} hitSlop={8} onPress={() => router.push(`/report/${p.person.id}`)}>
                  <Icon name="more" size={18} color={colors.textMuted} />
                </Pressable>
              ) : null}
            </View>
          );
        })}
      </View>
      <T v="bodySemi" color={colors.textMuted} style={{ fontSize: 14, textAlign: 'center', textDecorationLine: 'underline', marginTop: space.xs }} accessibilityRole="button">{tr.manage.cancelMatch}</T>
    </Screen>
  );
}
