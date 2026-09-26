import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Card, Icon, IconButton, ProgressBar, Screen, T } from '@/components';
import { colors, fonts, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { initials, publicName } from '@/lib/format';
import { crews, me, myStats } from '@/lib/mock';

export default function Profile() {
  const router = useRouter();
  const stat = (value: string, label: string, star?: boolean) => (
    <View style={{ flex: 1, padding: space.md, borderRadius: radii.md, backgroundColor: colors.surface2, gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <T v="priceLg">{value}</T>
        {star ? <Icon name="star" size={16} color={colors.accent} filled /> : null}
      </View>
      <T v="small" style={{ fontSize: 12 }}>{label}</T>
    </View>
  );
  return (
    <Screen bottomSpace={space.lg} style={{ gap: 18 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.md }}>
        <T v="h1">{tr.profile.title}</T>
        <IconButton icon="settings" label={tr.common.settings} onPress={() => router.push('/settings')} />
      </View>
      <Card style={{ borderRadius: radii.xl, padding: 18, gap: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
            <T style={{ fontFamily: fonts.display, fontSize: 30, color: colors.onAccent }}>{initials(me.firstName, me.lastName)}</T>
          </View>
          <View style={{ gap: 3, flex: 1 }}>
            <T v="titleLg">{publicName(me.firstName, me.lastName)}</T>
            <T v="small" style={{ fontSize: 14 }}>{tr.profile.inCity(myStats.city, myStats.monthsInCity)}</T>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
              <Icon name="shield" size={14} color={colors.success} />
              <T v="smallBold" color={colors.success}>{tr.profile.verified}</T>
            </View>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {stat(String(myStats.matches), tr.profile.matches)}
          {stat(`%${myStats.attendancePct}`, tr.profile.attendance)}
          {stat(myStats.fairPlay.toFixed(1).replace('.', ','), tr.profile.fairPlay, true)}
        </View>
      </Card>
      <View style={{ gap: space.md }}>
        <T v="title">{tr.profile.teammatesRating}</T>
        {tr.profile.skills.map((s, i) => (
          <View key={s} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
            <T v="small" style={{ width: 96, fontSize: 14 }}>{s}</T>
            <View style={{ flex: 1 }}><ProgressBar value={myStats.skills[i] / 5} /></View>
            <T v="bodyBold" style={{ width: 28, textAlign: 'right', fontSize: 14 }}>{myStats.skills[i].toFixed(1).replace('.', ',')}</T>
          </View>
        ))}
      </View>
      <View style={{ gap: 10 }}>
        <T v="title">{tr.profile.yourCrews}</T>
        {crews.map((c) => (
          <Card key={c.id} onPress={() => router.push('/crews')} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md }}>
            <View style={{ width: 40, height: 40, borderRadius: radii.md, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name={c.recurring ? 'repeat' : 'users'} size={20} color={colors.accent} />
            </View>
            <View style={{ gap: 2, flex: 1 }}>
              <T v="bodyBold">{c.name}</T>
              <T v="small">{c.meta}</T>
            </View>
          </Card>
        ))}
      </View>
    </Screen>
  );
}
