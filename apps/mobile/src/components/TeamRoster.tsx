import { Pressable, StyleSheet, View } from 'react-native';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { initials, publicName } from '@/lib/format';
import type { Participant, Person } from '@/lib/types';
import { AngledBox } from './Angled';
import { Icon } from './Icon';
import { tier } from './PlayerCard';
import { T } from './T';

/** "24 · OS": age and primary position, as under each name in the team lists. */
export const playerMeta = (p: Person) =>
  [p.age != null ? String(p.age) : null, p.positions?.[0] ? tr.card.positions[p.positions[0]] : null].filter(Boolean).join(' · ');

const SLOT_H = 100;

/**
 * Two squads (koyu / açık forma) of small FUT cards, half the capacity each (design/fifa Lobby).
 * Tapping an empty slot calls onSlot(team): join that side, or switch to it when already in the
 * match. No onSlot → slots aren't tappable. `cards` maps user id → card overall (match_cards).
 */
export function TeamRoster({ participants, capacity, myId, cards = {}, onSlot, onPlayer }: {
  participants: Participant[]; capacity: number; myId?: string; cards?: Record<string, number>; onSlot?: (team: 1 | 2) => void; onPlayer?: (userId: string) => void;
}) {
  const active = participants.filter((p) => p.status !== 'no_show');
  // Seats from before teams existed have no side: alternate them.
  const sideOf = (p: Participant, i: number): 1 | 2 => p.team ?? (i % 2 === 0 ? 1 : 2);
  const perSide = Math.ceil(capacity / 2);
  const iAmIn = active.some((p) => p.person.id === myId);
  return (
    <View style={styles.wrap}>
      {([1, 2] as const).map((team) => {
        const players = active.filter((p, i) => sideOf(p, i) === team).slice(0, perSide);
        const name = tr.match.teams[team - 1];
        const mine = players.some((p) => p.person.id === myId);
        const ovrs = players.map((p) => cards[p.person.id]).filter((n): n is number => n != null);
        const avg = ovrs.length ? Math.round(ovrs.reduce((a, b) => a + b, 0) / ovrs.length) : null;
        return (
          <View key={team} style={{ flex: 1, gap: 6 }}>
            <View style={styles.head}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 }}>
                {/* Shirt in the side's colour: dark fill for koyu, light for açık. */}
                <Icon name="shirt" size={18} color={team === 1 ? colors.text : colors.textMuted} filled={team === 1} />
                <T v="kicker" color={colors.text} numberOfLines={1} style={{ fontSize: 13, letterSpacing: 1.5, flexShrink: 1 }}>{name}</T>
              </View>
              {avg != null ? <T v="kicker" color={colors.gold} style={{ fontSize: 13, letterSpacing: 1 }}>{tr.match.teamAvg(avg)}</T> : null}
            </View>
            <View style={styles.grid}>
              {players.map((p) => {
                const meta = playerMeta(p.person);
                const who = publicName(p.person.firstName, p.person.lastName);
                const ovr = cards[p.person.id];
                const pos = p.person.positions?.[0] ? tr.card.positions[p.person.positions[0]] : '';
                const me = p.person.id === myId;
                return (
                  <Pressable key={p.person.id} style={styles.cell} disabled={!onPlayer} onPress={() => onPlayer?.(p.person.id)}
                    accessibilityRole={onPlayer ? 'button' : undefined} accessibilityLabel={tr.match.playerA11y(who, [ovr, meta].filter(Boolean).join(' · '))}
                    accessibilityHint={onPlayer ? tr.player.openA11y(who) : undefined}>
                    <AngledBox cut="card" gradient={tier(ovr ?? 70)} gradientAngle="diag" stroke={me ? colors.accentFill : undefined} strokeWidth={2.5} style={styles.card}>
                      <View style={styles.ovr}>
                        <T v="condensed" color={colors.cardInk} style={{ fontSize: 17, lineHeight: 17 }}>{ovr ?? ''}</T>
                        <T v="condensed" color={colors.cardInk} style={{ fontSize: 10, lineHeight: 12 }}>{pos}</T>
                      </View>
                      <View style={styles.face}>
                        <T v="condensed" color={colors.cardGoldA} style={{ fontSize: 15, lineHeight: 17 }}>{initials(p.person.firstName, p.person.lastName)}</T>
                      </View>
                      <T v="condensed" color={colors.cardInk} numberOfLines={1} style={{ fontSize: 13, lineHeight: 15, marginTop: 3, paddingHorizontal: 6 }}>{who}</T>
                      {p.person.age != null ? <T v="label" color={colors.cardInk} style={{ fontSize: 10, lineHeight: 12, letterSpacing: 0 }}>{tr.match.ageShort(p.person.age)}</T> : null}
                    </AngledBox>
                  </Pressable>
                );
              })}
              {Array.from({ length: Math.max(0, perSide - players.length) }, (_, i) => {
                const tappable = !!onSlot && !mine;
                const label = iAmIn ? tr.match.switchTeam(name) : tr.match.joinTeam(name);
                return (
                  <Pressable key={`e${i}`} style={styles.cell} disabled={!tappable} onPress={() => onSlot?.(team)} accessibilityRole={tappable ? 'button' : undefined}
                    accessibilityLabel={tappable ? label : tr.match.emptySlot}>
                    <AngledBox cut="card" fill={tappable ? colors.slotBg : 'transparent'} stroke={tappable ? colors.accent : colors.borderStrong} strokeWidth={1.5} dashed
                      style={[styles.card, { justifyContent: 'center', paddingTop: 0, paddingBottom: 8 }]}>
                      {tappable ? (
                        <>
                          <Icon name="plus" size={18} color={colors.accent} />
                          <T v="kicker" color={colors.accent} style={{ fontSize: 13, letterSpacing: 1 }}>{iAmIn ? tr.match.slotSwitch : tr.match.slotJoin}</T>
                        </>
                      ) : null}
                    </AngledBox>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2, gap: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 6 },
  cell: { width: '47.5%' },
  card: { height: SLOT_H, alignItems: 'center', paddingTop: 6 },
  ovr: { position: 'absolute', left: 8, top: 7, alignItems: 'center' },
  face: { width: 36, height: 36, borderRadius: 18, marginLeft: 18, backgroundColor: colors.cardInk, alignItems: 'center', justifyContent: 'center' },
});
