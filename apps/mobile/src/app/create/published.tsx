import { useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Button, Card, Header, Icon, ProgressBar, Screen, Spacer, T, TurfBackground, Loading } from '@/components';
import { colors, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, formatLongDateTime, formatTime, formatTRY, formatSeat } from '@/lib/format';
import { confirmedCount } from '@/lib/mock';
import { useMyLocation } from '@/lib/location';
import { useMatch } from '@/lib/queries';

export default function MatchPublished() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loc = useMyLocation();
  const { data: m, isError, refetch } = useMatch(id, loc);
  const [copied, setCopied] = useState(false);
  if (!m) return <Loading error={isError} onRetry={refetch} />;
  const count = confirmedCount(m);
  const link = `sahada.app/m/${m.shareCode}`;
  return (
    <Screen background={<TurfBackground />} style={{ gap: 16 }}>
      <Header onBack={() => router.replace('/explore')} backIcon="x" backLabel={tr.common.close} />
      <T v="hero" style={{ fontSize: 54, lineHeight: 56, marginTop: space.lg }}>{tr.create.liveA} <T v="hero" color={colors.accent} style={{ fontSize: 54, lineHeight: 56 }}>{tr.create.liveB}</T></T>
      <Card style={{ gap: 10 }}>
        <T v="title">{m.pitch.name.replace(' Halı Saha', '')} · {formatLongDateTime(m.startsAt)}</T>
        <T v="small" style={{ fontSize: 14 }}>{tr.create.liveMeta(FORMAT_LABEL[m.format], formatSeat(m.seatPriceKurus), formatTime(m.joinDeadline))}</T>
        <ProgressBar value={count / m.capacity} />
        <T v="bodyBold" color={colors.accent} style={{ fontSize: 14 }}>{m.ownerHosted ? tr.create.ownerOpen(count, m.capacity, Math.max(0, m.minPlayers - count)) : tr.create.youJoined(count, m.capacity, Math.max(0, m.minPlayers - count))}</T>
      </Card>
      <T v="muted">{tr.create.shareTip}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingLeft: 14, paddingRight: 8, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
        <T v="bodySemi" style={{ flex: 1 }}>{link}</T>
        <Pressable accessibilityRole="button" accessibilityLabel={tr.create.copyA11y} onPress={async () => { await Clipboard.setStringAsync(`https://${link}`); setCopied(true); }} hitSlop={3}
          style={{ height: 38, paddingHorizontal: 12, borderRadius: radii.sm, backgroundColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name={copied ? 'check' : 'copy'} size={16} />
          <T v="smallBold" style={{ fontSize: 14 }}>{copied ? tr.create.copied : tr.common.copy}</T>
        </Pressable>
      </View>
      <Spacer />
      <View style={{ gap: 10 }}>
        <Button icon="share" label={tr.create.shareGroups} onPress={() => Share.share({ message: `https://${link}` })} />
        <Button variant="secondary" label={tr.create.manage} onPress={() => router.push(`/match/${m.id}/manage`)} />
      </View>
    </Screen>
  );
}
