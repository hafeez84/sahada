import { useState } from 'react';
import { Linking, View } from 'react-native';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { AngledBox, Button, Card, Chip, ChipRow, Header, Icon, Screen, StickyBottomBar, T, type IconName } from '@/components';
import { colors, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { takeHref } from '@/lib/auth';
import { OWNER_HOME, setAppMode } from '@/lib/mode';
import { HEARD_FROM, saveHeardFrom } from '@/lib/queries';

function PermCard({ icon, title, body, note, cta, granted, onPress }: { icon: IconName; title: string; body: string; note?: string; cta: string; granted: boolean; onPress: () => void }) {
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <AngledBox cut="icon" fill={colors.surface2} style={{ width: 48, height: 44, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={22} color={colors.accent} />
        </AngledBox>
        <T v="condensed" style={{ fontSize: 20 }}>{title}</T>
      </View>
      <T v="muted" style={{ fontSize: 14, lineHeight: 20 }}>{body}</T>
      {note ? <T v="small">{note}</T> : null}
      <Button small label={granted ? tr.auth.granted : cta} icon={granted ? 'check' : undefined} variant={granted ? 'secondary' : 'primary'} onPress={onPress} />
    </Card>
  );
}

export default function Permissions() {
  const router = useRouter();
  // next=owner: a pitch admin's sign-up ends in owner mode (10m). Location was asked on the city step.
  const owner = useLocalSearchParams<{ next?: string }>().next === 'owner';
  const [notif, setNotif] = useState(false);
  // Refused once, the system never asks again: the button opens the phone's settings instead.
  const [denied, setDenied] = useState(false);
  const [heard, setHeard] = useState<(typeof HEARD_FROM)[number] | null>(null);
  const pickHeard = (h: (typeof HEARD_FROM)[number]) => { setHeard(h); saveHeardFrom(h); };
  const done = () => {
    if (owner) { setAppMode('owner'); router.replace(OWNER_HOME); } else router.replace('/explore');
    // The link opened before sign-up (a shared match), on top of home.
    const next = takeHref();
    if (next) router.push(next as Href);
  };

  const askNotifications = async () => {
    if (denied) { Linking.openSettings(); return; }
    try {
      // Imported lazily: Expo Go dropped push support in SDK 53 and throws at module load,
      // which would take the whole screen down. Real builds (and Phase 5) get the real prompt.
      const Notifications = await import('expo-notifications');
      const { status } = await Notifications.requestPermissionsAsync();
      setNotif(status === 'granted');
      setDenied(status === 'denied');
      // The profile exists by now (this screen follows profile setup).
      if (status === 'granted') {
        const [{ registerDevice }, { registerPush }] = await Promise.all([import('@/lib/device'), import('@/lib/push')]);
        await registerDevice().then(registerPush).catch(() => {});
      }
    } catch {
      setNotif(false);
    }
  };
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen pad={sizes.authPad} bottomSpace={150} style={{ gap: 14 }}>
        <Header backLabel={tr.common.back} />
        <T v="h1">{tr.auth.permsTitle}</T>
        <T v="muted">{owner ? tr.auth.permsOwnerIntro : tr.auth.permsIntro}</T>
        <PermCard icon="bell" title={tr.auth.notifTitle} body={tr.auth.notifBody} note={denied ? tr.auth.notifDenied : undefined}
          cta={denied ? tr.auth.notifSettings : tr.auth.notifCta} granted={notif} onPress={askNotifications} />
        <Card style={{ gap: space.md }}>
          <T v="condensed" style={{ fontSize: 20 }}>{tr.auth.heardTitle}</T>
          <ChipRow wrap>
            {HEARD_FROM.map((h) => <Chip key={h} label={tr.auth.heardFrom[h]} selected={heard === h} onPress={() => pickHeard(h)} />)}
          </ChipRow>
          <T v="small">{tr.auth.heardNote}</T>
        </Card>
      </Screen>
      <StickyBottomBar>
        <Button label={owner ? tr.auth.permsOwnerCta : tr.auth.showMatches} onPress={done} />
        <Button variant="ghost" small label={tr.common.notNow} onPress={done} />
      </StickyBottomBar>
    </View>
  );
}
