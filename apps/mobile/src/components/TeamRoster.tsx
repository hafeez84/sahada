import { Pressable, StyleSheet, View } from 'react-native';
import { colors, radii, space, themed } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { initials, publicName } from '@/lib/format';
import type { Participant, Person } from '@/lib/types';
import { Avatar } from './Avatar';
import { Icon } from './Icon';
import { T } from './T';

/** "24 · OS": age and primary position, as under each name in the team lists. */
export const playerMeta = (p: Person) =>
  [p.age != null ? String(p.age) : null, p.positions?.[0] ? tr.card.positions[p.positions[0]] : null].filter(Boolean).join(' · ');

/**
 * Two sides (koyu / açık forma), half the capacity each. Tapping an empty slot calls onSlot(team):
 * join that side, or switch to it when already in the match. No onSlot → slots aren't tappable.
 */
export function TeamRoster({ participants, capacity, myId, onSlot, onPlayer }: {
  participants: Participant[]; capacity: number; myId?: string; onSlot?: (team: 1 | 2) => void; onPlayer?: (userId: string) => void;
}) {
  const active = participants.filter((p) => p.status !== 'no_show');
  // Seats from before teams existed have no side: alternate them.
  const sideOf = (p: Participant, i: number): 1 | 2 => p.team ?? (i % 2 === 0 ? 1 : 2);
  const perSide = Math.ceil(capacity / 2);
  const iAmIn = active.some((p) => p.person.id === myId);
  return (
    <View style={styles.wrap}>
      {([1, 2] as const).map((team) => {
        const dark = team === 1;
        const fg = dark ? colors.onJerseyDark : colors.onJerseyLight;
        const muted = dark ? colors.onJerseyDarkMuted : colors.onJerseyLightMuted;
        const players = active.filter((p, i) => sideOf(p, i) === team);
        const name = tr.match.teams[team - 1];
        const mine = players.some((p) => p.person.id === myId);
        return (
          <View key={team} style={[styles.side, { backgroundColor: dark ? colors.jerseyDark : colors.jerseyLight }]}>
            <View style={styles.head}>
              <Icon name="shirt" size={26} color={fg} />
              <T v="smallBold" color={fg}>{name}</T>
            </View>
            {players.slice(0, perSide).map((p, i) => {
              const meta = playerMeta(p.person);
              const who = publicName(p.person.firstName, p.person.lastName);
              return (
                <Pressable key={p.person.id} style={styles.row} disabled={!onPlayer} onPress={() => onPlayer?.(p.person.id)}
                  accessibilityRole={onPlayer ? 'button' : undefined} accessibilityLabel={tr.match.playerA11y(who, meta)}
                  accessibilityHint={onPlayer ? tr.player.openA11y(who) : undefined}>
                  <Avatar text={initials(p.person.firstName, p.person.lastName)} size={38} tone={p.isOrganizer ? 'accent' : i + team} />
                  <View style={{ flex: 1 }}>
                    <T v="bodySemi" color={fg} numberOfLines={1} style={{ fontSize: 14 }}>{who}</T>
                    {meta ? <T v="small" color={muted} style={{ fontSize: 12 }}>{meta}</T> : null}
                  </View>
                </Pressable>
              );
            })}
            {Array.from({ length: Math.max(0, perSide - players.length) }, (_, i) => {
              const tappable = !!onSlot && !mine;
              const label = iAmIn ? tr.match.switchTeam(name) : tr.match.joinTeam(name);
              return (
                <Pressable key={`e${i}`} disabled={!tappable} onPress={() => onSlot?.(team)} accessibilityRole={tappable ? 'button' : undefined}
                  accessibilityLabel={tappable ? label : tr.match.emptySlot} style={styles.row}>
                  <Avatar empty emptyAccent={tappable && i === 0} size={38} />
                  <T v="smallBold" color={tappable && i === 0 ? fg : muted} numberOfLines={1} style={{ flex: 1 }}>
                    {tappable && i === 0 ? (iAmIn ? tr.match.slotSwitch : tr.match.slotJoin) : '—'}
                  </T>
                </Pressable>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const styles = themed(() => StyleSheet.create({
  wrap: { flexDirection: 'row', borderRadius: radii.card, overflow: 'hidden', borderWidth: 1, borderColor: colors.border },
  side: { flex: 1, paddingHorizontal: space.md, paddingVertical: space.lg, gap: space.xs },
  head: { alignItems: 'center', gap: space.xs, marginBottom: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48 },
}));
