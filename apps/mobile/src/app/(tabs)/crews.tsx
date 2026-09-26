import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { AvatarStack, Button, Card, Icon, Screen, T } from '@/components';
import { colors, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { initials } from '@/lib/format';
import { crews } from '@/lib/mock';

export default function Crews() {
  const router = useRouter();
  return (
    <Screen bottomSpace={space.lg} style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: space.md }}>
        <T v="h1">{tr.crews.title}</T>
        <Button small label={tr.crews.newCrew} icon="plus" style={{ height: 38, paddingHorizontal: 14, borderRadius: radii.md }} />
      </View>
      <T v="muted" style={{ fontSize: 14, lineHeight: 20 }}>{tr.crews.intro}</T>
      {crews.map((c) => (
        <Card key={c.id}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <View style={{ gap: 2, flex: 1 }}>
              <T v="title">{c.name}</T>
              <T v="small">{c.meta}</T>
            </View>
            {c.recurring ? <Icon name="repeat" size={20} color={colors.accent} /> : null}
          </View>
          <AvatarStack items={c.members.map((m) => initials(m.firstName, m.lastName))} />
          {c.nextMatchId ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.md, borderRadius: radii.md, backgroundColor: colors.surface2 }}>
              <Icon name="calendar" size={16} />
              <T v="body" style={{ flex: 1, fontSize: 14 }}>{tr.crews.next(c.nextLabel ?? '')}</T>
              <T v="bodyBold" color={colors.accent} style={{ fontSize: 14 }} onPress={() => router.push(`/match/${c.nextMatchId}`)} accessibilityRole="link">{tr.common.go}</T>
            </View>
          ) : (
            <Button small label={tr.crews.createWith} onPress={() => router.push('/create')} />
          )}
        </Card>
      ))}
      <Card dashed style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Icon name="users" size={22} color={colors.textMuted} />
        <T v="small" style={{ flex: 1, fontSize: 14, lineHeight: 20 }}>{tr.crews.suggest(11)}</T>
        <Button small variant="secondary" label={tr.crews.build} style={{ height: 36, paddingHorizontal: 12 }} />
      </Card>
    </Screen>
  );
}
