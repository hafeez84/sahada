import { Pressable, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { AngledBox, ErrorState, Header, Icon, Loading, Screen, T, type IconName } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { setAppMode } from '@/lib/mode';
import { useMarkNotificationsRead, useNotifications } from '@/lib/queries';
import type { NotificationItem } from '@/lib/types';

// Colour names, not values: `colors` changes with the theme, so they're looked up at render time.
const KIND: Record<NotificationItem['kind'], { icon: IconName; color: 'success' | 'accent' | 'textMuted' | 'text' | 'gold'; filled?: boolean }> = {
  confirmed: { icon: 'check', color: 'success' },
  spot: { icon: 'users', color: 'accent' },
  booking: { icon: 'phone', color: 'accent' },
  refund: { icon: 'refund', color: 'success' },
  cancelled: { icon: 'x', color: 'textMuted' },
  rating: { icon: 'star', color: 'gold', filled: true },
  crew: { icon: 'users', color: 'text' },
  rescheduled: { icon: 'clock', color: 'accent' },
  favorite: { icon: 'heart', color: 'accent', filled: true },
  account: { icon: 'shield', color: 'textMuted' },
  reminder: { icon: 'clock', color: 'accent' },
  cup: { icon: 'trophy', color: 'gold' },
  week: { icon: 'calendar', color: 'accent' },
  card: { icon: 'trending', color: 'gold' },
};

export default function Notifications() {
  const router = useRouter();
  const { data: notifications = [], isError, isSuccess, isPending, refetch } = useNotifications();
  const markAllRead = useMarkNotificationsRead();
  const today = notifications.filter((n) => n.section === 'today');
  const week = notifications.filter((n) => n.section === 'week');
  const row = (n: NotificationItem) => {
    const k = KIND[n.kind];
    return (
      // Only rows that lead somewhere are buttons.
      <Pressable key={n.id} accessibilityRole={n.href ? 'button' : 'text'} accessibilityLabel={`${n.title}. ${n.body}`} disabled={!n.href}
        onPress={() => { if (!n.href) return; if (n.owner) setAppMode('owner'); router.push(n.href as Href); }}>
        <AngledBox cut="panel" fill={n.unread ? colors.panel : 'transparent'} stroke={n.unread ? colors.line : undefined} style={{ flexDirection: 'row', gap: space.md, padding: space.md, paddingLeft: 18, paddingRight: 22 }}>
          {n.unread ? <View style={{ position: 'absolute', left: 6, top: 26, width: 6, height: 6, backgroundColor: colors.accent }} /> : null}
          <AngledBox cut="icon" fill={colors.surface2} style={{ width: 44, height: 40, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={k.icon} size={19} color={colors[k.color]} filled={k.filled} />
          </AngledBox>
          <View style={{ flex: 1, gap: 2 }}>
            <T v="bodyBold">{n.title}</T>
            <T v="small">{n.body}</T>
          </View>
          <T v="small" style={{ fontSize: 12 }}>{n.time}</T>
        </AngledBox>
      </Pressable>
    );
  };
  return (
    <Screen style={{ gap: 6 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} right={
        <T v="kicker" color={colors.gold} accessibilityRole="button" disabled={markAllRead.isPending} accessibilityState={{ disabled: markAllRead.isPending }}
          onPress={() => markAllRead.mutate()} style={{ paddingRight: space.sm, paddingVertical: space.md, fontSize: 12, letterSpacing: 1 }}>{tr.notifications.markAll}</T>
      } />
      <T v="h1" style={{ marginVertical: space.sm }}>{tr.notifications.title}</T>
      {today.length ? <T v="kicker">{tr.notifications.today}</T> : null}
      {today.map(row)}
      {week.length ? <T v="kicker" style={{ marginTop: space.sm }}>{tr.notifications.thisWeek}</T> : null}
      {week.map(row)}
      {isPending ? <Loading /> : null}
      {isError && !notifications.length ? <ErrorState onRetry={refetch} /> : null}
      {isSuccess && !notifications.length ? <T v="muted" style={{ textAlign: 'center', marginTop: space.lg }}>{tr.notifications.empty}</T> : null}
    </Screen>
  );
}
