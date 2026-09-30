import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Card, Icon, IconButton, ProgressBar, Screen, T } from '@/components';
import { colors, fonts, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { initials, publicName } from '@/lib/format';
import { useMyCrews, useMyProfile } from '@/lib/queries';
// Per-skill sub-ratings (Pas/Şut/Kondisyon/Takım oyunu) aren't collected anywhere yet — SPEC §7.3
// explicitly scopes them out of v1 ("shows overall only"). Keeping the section with its mock
// values rather than removing it outright, matching the approved screen design.
import { myStats } from '@/lib/mock';

export default function Profile() {
  const router = useRouter();
  const { data: profile } = useMyProfile();
  const { data: crews = [] } = useMyCrews();
  const stat = (value: string, label: string, star?: boolean) => (
    <View style={{ flex: 1, padding: space.md, borderRadius: radii.md, backgroundColor: colors.surface2, gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <T v="priceLg">{value}</T>
        {star ? <Icon name="star" size={16} color={colors.accent} filled /> : null}
      </View>
      <T v="small" style={{ fontSize: 12 }}>{label}</T>
    </View>
  );

  if (!profile) return null;

  return (
    <Screen bottomSpace={space.lg} style={{ gap: 18 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: space.md }}>
        <T v="h1">{tr.profile.title}</T>
        <IconButton icon="settings" label={tr.common.settings} onPress={() => router.push('/settings')} />
      </View>
      <Card style={{ borderRadius: radii.xl, padding: 18, gap: space.lg }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
            <T style={{ fontFamily: fonts.display, fontSize: 30, color: colors.onAccent }}>{initials(profile.firstName, profile.lastName)}</T>
          </View>
          <View style={{ gap: 3, flex: 1 }}>
            <T v="titleLg">{publicName(profile.firstName, profile.lastName)}</T>
            <T v="small" style={{ fontSize: 14 }}>{tr.profile.inCity(profile.city, profile.monthsSinceJoined)}</T>
            {profile.verified ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <Icon name="shield" size={14} color={colors.success} />
                <T v="smallBold" color={colors.success}>{tr.profile.verified}</T>
              </View>
            ) : null}
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {stat(String(profile.matchesPlayed), tr.profile.matches)}
          {stat(profile.reliabilityPct == null ? 'Yeni' : `%${profile.reliabilityPct}`, tr.profile.attendance)}
          {stat(profile.fairPlayAvg == null ? 'Yeni' : profile.fairPlayAvg.toFixed(1).replace('.', ','), tr.profile.fairPlay, profile.fairPlayAvg != null)}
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
