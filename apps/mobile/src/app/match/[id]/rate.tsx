import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Avatar, Button, Card, Header, Icon, Screen, StickyBottomBar, T } from '@/components';
import { colors, radii, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { formatDayTime, initials, publicName } from '@/lib/format';
import { findMatch, me } from '@/lib/mock';

export default function RateMatch() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const m = findMatch(id);
  const mates = m.participants.filter((p) => p.person.id !== me.id).slice(0, 3);
  const [stars, setStars] = useState<Record<string, number>>({ [mates[0]?.person.id ?? '']: 4, [mates[1]?.person.id ?? '']: 5 });
  const [noShow, setNoShow] = useState<Record<string, boolean>>({ [mates[2]?.person.id ?? '']: true });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen bottomSpace={110} style={{ gap: 14 }}>
        <Header onBack={() => router.back()} backIcon="x" backLabel={tr.common.close} title={<T v="small" style={{ fontSize: 14 }}>{m.pitch.name.replace(' Halı Saha', '')} · {formatDayTime(m.startsAt)}</T>} />
        <T v="h1" style={{ fontSize: 34 }}>{tr.rate.title}</T>
        <T v="muted" style={{ fontSize: 14 }}>{tr.rate.intro}</T>
        {mates.map((p, idx) => {
          const pid = p.person.id;
          const name = publicName(p.person.firstName, p.person.lastName);
          const absent = !!noShow[pid];
          return (
            <Card key={pid} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingHorizontal: space.md }}>
              <Avatar text={initials(p.person.firstName, p.person.lastName)} tone={idx} />
              <View style={{ flex: 1, gap: 4 }}>
                <T v="bodyBold">{name}</T>
                {absent ? (
                  <T v="small">{tr.rate.cantRate}</T>
                ) : (
                  <View style={{ flexDirection: 'row', gap: 3 }}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Pressable key={n} accessibilityRole="button" accessibilityLabel={tr.rate.starA11y(name, n)} hitSlop={4} onPress={() => setStars((s) => ({ ...s, [pid]: n }))}>
                        <Icon name="star" size={20} filled color={n <= (stars[pid] ?? 0) ? colors.accent : colors.borderStrong} />
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: absent }}
                onPress={() => setNoShow((s) => ({ ...s, [pid]: !absent }))}
                style={{ height: 32, paddingHorizontal: 10, borderRadius: 16, borderWidth: 1, borderColor: absent ? colors.accent : colors.success, flexDirection: 'row', alignItems: 'center', gap: 4 }}
              >
                {!absent ? <Icon name="check" size={13} color={colors.success} strokeWidth={2.5} /> : null}
                <T v="smallBold" color={absent ? colors.accent : colors.success}>{absent ? tr.rate.noShow : tr.rate.came}</T>
              </Pressable>
            </Card>
          );
        })}
        <Card highlight>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 40, height: 40, borderRadius: radii.md, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="repeat" size={20} color={colors.accent} />
            </View>
            <View style={{ gap: 2 }}>
              <T v="title">{tr.rate.repeatTitle}</T>
              <T v="small">{formatDayTime(new Date(m.startsAt.getTime() + 7 * 864e5))} · {m.pitch.name.replace(' Halı Saha', '')}</T>
            </View>
          </View>
          <T v="small">{tr.rate.repeatNote}</T>
          <Button small label={tr.rate.repeat} onPress={() => router.push('/create/published')} />
        </Card>
        <Button variant="secondary" small icon="users" label={tr.rate.saveCrew} onPress={() => router.push('/crews')} />
      </Screen>
      <StickyBottomBar>
        <Button variant="light" label={tr.rate.submit} onPress={() => router.replace('/profile')} />
      </StickyBottomBar>
    </View>
  );
}
