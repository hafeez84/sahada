import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Card, Icon, Screen, Segmented, StatusChip, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, formatDayTime, formatTRY } from '@/lib/format';
import { confirmedCount, findMatch, me, pastMatch } from '@/lib/mock';

export default function MyMatches() {
  const router = useRouter();
  const [tab, setTab] = useState(0);
  const joined = findMatch('m-1');
  const confirmed = findMatch('m-4');
  const mine = findMatch('m-5');
  const short = (n: string) => n.replace(' Halı Saha', '');

  return (
    <Screen bottomSpace={space.lg} style={{ gap: 12 }}>
      <T v="h1" style={{ marginTop: space.md }}>{tr.myMatches.title}</T>
      <Segmented items={[tr.myMatches.upcoming, tr.myMatches.past]} value={tab} onChange={setTab} />
      <Card onPress={() => router.push(`/match/${joined.id}`)} style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T v="price" style={{ textTransform: 'uppercase' }}>{formatDayTime(joined.startsAt)}</T>
          <StatusChip tone="accent" icon={null} label={tr.myMatches.collecting(confirmedCount(joined) + 0, joined.capacity)} />
        </View>
        <T v="bodySemi">{short(joined.pitch.name)} · {FORMAT_LABEL[joined.format]}</T>
        <T v="small">{tr.myMatches.paid(formatTRY(joined.serviceFeeKurus), formatTRY(joined.seatPriceKurus))}</T>
      </Card>
      <Card style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T v="price" style={{ textTransform: 'uppercase' }}>{formatDayTime(confirmed.startsAt)}</T>
          <StatusChip label={tr.myMatches.confirmed} />
        </View>
        <T v="bodySemi">{short(confirmed.pitch.name)} · {FORMAT_LABEL[confirmed.format]}</T>
        <T v="small">{tr.myMatches.checkinOpens}</T>
        <View style={{ flexDirection: 'row', gap: space.lg, marginTop: space.xs }}>
          <T v="bodyBold" color={colors.accent} style={{ fontSize: 14 }} onPress={() => router.push(`/match/${confirmed.id}/checkin`)} accessibilityRole="link">{tr.myMatches.matchDay}</T>
          <T v="bodySemi" color={colors.textMuted} style={{ fontSize: 14 }} onPress={() => router.push(`/match/${confirmed.id}/cancel`)} accessibilityRole="link">{tr.myMatches.leave}</T>
        </View>
      </Card>
      <Card onPress={() => router.push(mine.organizer.id === me.id ? `/match/${mine.id}/booking` : `/match/${mine.id}`)} style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <T v="price" style={{ textTransform: 'uppercase' }}>{formatDayTime(mine.startsAt)}</T>
          <StatusChip tone="light" icon="users" label={tr.myMatches.youOrganize} />
        </View>
        <T v="bodySemi">{short(mine.pitch.name)} · {FORMAT_LABEL[mine.format]}</T>
        <T v="small">{confirmedCount(mine)}/{mine.capacity}</T>
      </Card>
      <T v="label" style={{ marginTop: space.xs }}>{tr.myMatches.lastWeek}</T>
      <Card dashed style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="bodySemi" color={colors.textMuted}>{pastMatch.label}</T>
          <T v="small">{tr.myMatches.cancelledRefunded(formatTRY(pastMatch.refundKurus))}</T>
        </View>
        <Icon name="refund" size={20} color={colors.textMuted} />
      </Card>
    </Screen>
  );
}
