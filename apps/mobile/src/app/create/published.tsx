import { useState } from 'react';
import { Pressable, Share, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import { Button, Card, Header, Icon, ProgressBar, Screen, T, TurfBackground } from '@/components';
import { colors, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { FORMAT_LABEL, formatLongDate, formatTime, formatTRY } from '@/lib/format';
import { findMatch } from '@/lib/mock';

export default function MatchPublished() {
  const router = useRouter();
  const m = findMatch('m-4');
  const [copied, setCopied] = useState(false);
  const link = `sahada.app/m/${m.shareCode}`;
  return (
    <Screen background={<TurfBackground />} style={{ gap: 16 }}>
      <Header onBack={() => router.replace('/explore')} backIcon="x" backLabel={tr.common.close} />
      <T v="hero" style={{ fontSize: 54, lineHeight: 56, marginTop: space.lg }}>{tr.create.liveA} <T v="hero" color={colors.accent} style={{ fontSize: 54, lineHeight: 56 }}>{tr.create.liveB}</T></T>
      <Card style={{ gap: 10 }}>
        <T v="title">{m.pitch.name.replace(' Halı Saha', '')} · {formatLongDate(m.startsAt)}, {formatTime(m.startsAt)}</T>
        <T v="small" style={{ fontSize: 14 }}>{tr.create.liveMeta(FORMAT_LABEL[m.format], formatTRY(m.seatPriceKurus), formatTime(m.joinDeadline))}</T>
        <ProgressBar value={1 / m.capacity} />
        <T v="bodyBold" color={colors.accent} style={{ fontSize: 14 }}>{tr.create.youJoined(1, m.capacity, m.minPlayers - 1)}</T>
      </Card>
      <T v="muted">{tr.create.shareTip}</T>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingLeft: 14, paddingRight: 8, borderRadius: radii.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
        <T v="bodySemi" style={{ flex: 1 }}>{link}</T>
        <Pressable accessibilityRole="button" accessibilityLabel={tr.create.copyA11y} onPress={async () => { await Clipboard.setStringAsync(`https://${link}`); setCopied(true); }}
          style={{ height: 38, paddingHorizontal: 12, borderRadius: radii.sm, backgroundColor: colors.border, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Icon name={copied ? 'check' : 'copy'} size={16} />
          <T v="smallBold" style={{ fontSize: 14 }}>{copied ? tr.create.copied : tr.common.copy}</T>
        </Pressable>
      </View>
      <View style={{ gap: 10, marginTop: space.lg }}>
        <Button icon="share" label={tr.create.shareGroups} onPress={() => Share.share({ message: `https://${link}` })} />
        <Button variant="secondary" label={tr.create.manage} onPress={() => router.push(`/match/${m.id}/manage`)} />
      </View>
    </Screen>
  );
}
