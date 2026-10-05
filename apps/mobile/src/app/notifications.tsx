import { Pressable, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { ErrorState, Header, Icon, Screen, T, type IconName } from '@/components';
import { colors, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useMarkNotificationsRead, useNotifications } from '@/lib/queries';
import type { NotificationItem } from '@/lib/types';

const KIND: Record<NotificationItem['kind'], { icon: IconName; color: string; filled?: boolean }> = {
  confirmed: { icon: 'check', color: colors.success },
  spot: { icon: 'users', color: colors.accent },
  booking: { icon: 'phone', color: colors.accent },
  refund: { icon: 'refund', color: colors.success },
  cancelled: { icon: 'x', color: colors.textMuted },
  rating: { icon: 'star', color: colors.accent, filled: true },
  crew: { icon: 'users', color: colors.text },
  rescheduled: { icon: 'clock', color: colors.accent },
  favorite: { icon: 'heart', color: colors.accent, filled: true },
  account: { icon: 'shield', color: colors.textMuted },
  reminder: { icon: 'clock', color: colors.accent },
};

export default function Notifications() {
  const router = useRouter();
  const { data: notifications = [], isError, isSuccess, refetch } = useNotifications();
  const markAllRead = useMarkNotificationsRead();
  const today = notifications.filter((n) => n.section === 'today');
  const week = notifications.filter((n) => n.section === 'week');
  const row = (n: NotificationItem) => {
    const k = KIND[n.kind];
    return (
      <Pressable key={n.id} accessibilityRole="button" onPress={() => n.href && router.push(n.href as Href)}
        style={{ flexDirection: 'row', gap: space.md, padding: space.md, paddingLeft: 18, borderRadius: radii.lg, backgroundColor: n.unread ? colors.surface : 'transparent' }}>
        {n.unread ? <View style={{ position: 'absolute', left: 6, top: 24, width: 6, height: 6, borderRadius: 3, backgroundColor: colors.accent }} /> : null}
        <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={k.icon} size={19} color={k.color} filled={k.filled} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <T v="bodyBold">{n.title}</T>
          <T v="small">{n.body}</T>
        </View>
        <T v="small" style={{ fontSize: 12 }}>{n.time}</T>
      </Pressable>
    );
  };
  return (
    <Screen style={{ gap: 6 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} right={<T v="smallBold" color={colors.accent} accessibilityRole="button" onPress={() => markAllRead.mutate()} style={{ paddingRight: space.sm }}>{tr.notifications.markAll}</T>} />
      <T v="h1" style={{ marginVertical: space.sm }}>{tr.notifications.title}</T>
      {today.length ? <T v="label">{tr.notifications.today}</T> : null}
      {today.map(row)}
      {week.length ? <T v="label" style={{ marginTop: space.sm }}>{tr.notifications.thisWeek}</T> : null}
      {week.map(row)}
      {isError && !notifications.length ? <ErrorState onRetry={refetch} /> : null}
      {isSuccess && !notifications.length ? <T v="muted" style={{ textAlign: 'center', marginTop: space.lg }}>{tr.notifications.empty}</T> : null}
    </Screen>
  );
}
