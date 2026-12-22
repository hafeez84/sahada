import { useState } from 'react';
import { Pressable, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { AngledBox, Button, Header, Icon, InviteSheet, Screen, Spacer, T, Loading } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { OWNER_HOME, useAppMode } from '@/lib/mode';
import { FORMAT_LABEL, formatLongDateTime, formatTime, formatTRY, formatSeat } from '@/lib/format';
import { confirmedCount } from '@/lib/mock';
import { useMyLocation } from '@/lib/location';
import { useMatch } from '@/lib/queries';

export default function MatchPublished() {
  const mode = useAppMode();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const loc = useMyLocation();
  const { data: m, isError, refetch } = useMatch(id, loc);
  const [copied, setCopied] = useState(false);
  const [inviting, setInviting] = useState(false);
  if (!m) return <Loading error={isError} onRetry={refetch} />;
  const count = confirmedCount(m);
  const link = `sahada.top/m/${m.shareCode}`;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen backdrop="night" style={{ gap: 16 }}>
        <Header onBack={() => router.replace(mode === 'owner' ? OWNER_HOME : '/explore')} backIcon="x" backLabel={tr.common.close} />
        <View style={{ alignItems: 'center', gap: 10, marginTop: space.md }}>
          <AngledBox cut="button" fill={colors.success} style={{ paddingHorizontal: 14, paddingVertical: 4 }}>
            <T v="kicker" color={colors.onAccent} style={{ letterSpacing: 3 }}>{tr.create.onAir}</T>
          </AngledBox>
          <T v="hero" style={{ fontSize: 60, lineHeight: 58, textAlign: 'center' }}>{tr.create.liveA} <T v="hero" color={colors.accent} style={{ fontSize: 60, lineHeight: 58 }}>{tr.create.liveB}</T></T>
        </View>
        <AngledBox cut="panel" fill={colors.panel} stroke={colors.goldFillB} style={{ padding: space.lg, paddingRight: 24, gap: 6 }}>
          <T v="condensed" style={{ fontSize: 22, lineHeight: 24 }}>{m.pitch.name.replace(' Halı Saha', '')} · {formatLongDateTime(m.startsAt)}</T>
          <T v="small" style={{ fontSize: 13 }}>{tr.create.liveMeta(FORMAT_LABEL[m.format], formatSeat(m.seatPriceKurus), formatTime(m.joinDeadline))}</T>
          {/* One angled tick per seat: filled seats gold. */}
          <View style={{ flexDirection: 'row', gap: 4, marginTop: 6 }}>
            {Array.from({ length: m.capacity }, (_, i) => <AngledBox key={i} cut="icon" fill={i < count ? colors.gold : colors.track} style={{ flex: 1, height: 12 }} />)}
          </View>
          <T v="kicker" color={colors.accent} style={{ fontSize: 14, letterSpacing: 1 }}>
            {m.ownerHosted ? tr.create.ownerOpen(count, m.capacity, Math.max(0, m.minPlayers - count)) : tr.create.youJoined(count, m.capacity, Math.max(0, m.minPlayers - count))}
          </T>
        </AngledBox>
        <T v="kicker" style={{ marginTop: space.xs }}>{tr.create.fillSquad}</T>
        <T v="small" style={{ marginTop: -8 }}>{tr.create.shareTip}</T>
        <AngledBox cut="button" fill={colors.panel} stroke={colors.line} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, paddingLeft: 18, paddingRight: 12 }}>
          <T v="bodySemi" style={{ flex: 1 }} numberOfLines={1}>{link}</T>
          <Pressable accessibilityRole="button" accessibilityLabel={tr.create.copyA11y} onPress={async () => { await Clipboard.setStringAsync(`https://${link}`); setCopied(true); }} hitSlop={3}>
            <AngledBox cut="button" gradient={[colors.cardGoldA, colors.goldFillB]} style={{ height: 38, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Icon name={copied ? 'check' : 'copy'} size={16} color={colors.onAccent} />
              <T v="chip" color={colors.onAccent} style={{ fontSize: 14 }}>{copied ? tr.create.copied : tr.common.copy}</T>
            </AngledBox>
          </Pressable>
        </AngledBox>
        <Spacer />
        <View style={{ gap: 10 }}>
          <Button icon="users" label={tr.invite.button} onPress={() => setInviting(true)} />
          <Button variant="secondary" label={tr.create.manage} onPress={() => router.push(`/match/${m.id}/manage`)} />
        </View>
      </Screen>
      {inviting ? <InviteSheet match={m} onClose={() => setInviting(false)} /> : null}
    </View>
  );
}
