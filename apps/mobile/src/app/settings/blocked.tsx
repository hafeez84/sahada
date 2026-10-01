import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Avatar, Button, Header, Screen, T } from '@/components';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { useBlockedUsers, useUnblock } from '@/lib/queries';

export default function BlockedUsers() {
  const router = useRouter();
  const { data: blocked = [], isLoading } = useBlockedUsers();
  const unblock = useUnblock();
  return (
    <Screen style={{ gap: 14 }}>
      <Header onBack={() => router.back()} backLabel={tr.common.back} title={tr.settings.blocked} />
      <T v="muted" style={{ fontSize: 14, lineHeight: 20 }}>{tr.blocked.intro}</T>
      {!isLoading && blocked.length === 0 ? <T v="muted" style={{ textAlign: 'center', marginTop: space.lg }}>{tr.blocked.empty}</T> : null}
      {blocked.map((b, i) => (
        <View key={b.id} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm, borderBottomWidth: 1, borderBottomColor: colors.divider }}>
          <Avatar text={b.name.slice(0, 1)} size={36} tone={i} />
          <T v="bodySemi" style={{ flex: 1 }}>{b.name}</T>
          <Button small variant="secondary" label={tr.blocked.unblock} accessibilityLabel={tr.blocked.unblockA11y(b.name)}
            loading={unblock.isPending && unblock.variables === b.id} onPress={() => unblock.mutate(b.id)} />
        </View>
      ))}
    </Screen>
  );
}
