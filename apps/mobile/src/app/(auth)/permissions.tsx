import { useState } from 'react';
import { View } from 'react-native';
import { useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { Button, Card, Header, Icon, Screen, StepIndicator, StickyBottomBar, T, type IconName } from '@/components';
import { colors, radii, sizes, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';

function PermCard({ icon, title, body, cta, granted, onPress }: { icon: IconName; title: string; body: string; cta: string; granted: boolean; onPress: () => void }) {
  return (
    <Card>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ width: 44, height: 44, borderRadius: radii.md, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={icon} size={22} color={colors.accent} />
        </View>
        <T v="title" style={{ fontSize: 18 }}>{title}</T>
      </View>
      <T v="muted" style={{ fontSize: 14, lineHeight: 20 }}>{body}</T>
      <Button small label={granted ? tr.auth.granted : cta} icon={granted ? 'check' : undefined} variant={granted ? 'secondary' : 'primary'} onPress={onPress} />
    </Card>
  );
}

export default function Permissions() {
  const router = useRouter();
  const [loc, setLoc] = useState(false);
  const [notif, setNotif] = useState(false);

  // Both are skippable (SPEC §3): a denial just leaves the card un-ticked.
  const askLocation = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    setLoc(status === 'granted');
  };
  const askNotifications = async () => {
    try {
      // Imported lazily: Expo Go dropped push support in SDK 53 and throws at module load,
      // which would take the whole screen down. Real builds (and Phase 5) get the real prompt.
      const Notifications = await import('expo-notifications');
      const { status } = await Notifications.requestPermissionsAsync();
      setNotif(status === 'granted');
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
        <Header onBack={() => router.back()} backLabel={tr.common.back} right={<StepIndicator step={3} />} />
        <T v="h1">{tr.auth.permsTitle}</T>
        <T v="muted">{tr.auth.permsIntro}</T>
        <PermCard icon="pin" title={tr.auth.locationTitle} body={tr.auth.locationBody} cta={tr.auth.locationCta} granted={loc} onPress={askLocation} />
        <PermCard icon="bell" title={tr.auth.notifTitle} body={tr.auth.notifBody} cta={tr.auth.notifCta} granted={notif} onPress={askNotifications} />
      </Screen>
      <StickyBottomBar>
        <Button label={tr.auth.showMatches} onPress={() => router.replace('/explore')} />
        <Button variant="ghost" small label={tr.common.notNow} onPress={() => router.replace('/explore')} />
      </StickyBottomBar>
    </View>
  );
}
