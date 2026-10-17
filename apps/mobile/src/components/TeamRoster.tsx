import { Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { colors, space } from '@/theme/tokens';
import { tr } from '@/i18n/tr';
import { initials, publicName } from '@/lib/format';
import type { Participant, Person } from '@/lib/types';
import { AngledBox } from './Angled';
import { Icon } from './Icon';
import { FutMini } from './PlayerCard';
import { T } from './T';

/** "24 · OS": age and primary position, as under each name in the team lists. */
export const playerMeta = (p: Person) =>
  [p.age != null ? String(p.age) : null, p.positions?.[0] ? tr.card.positions[p.positions[0]] : null].filter(Boolean).join(' · ');

const SLOT_H = 100;

/**
 * Two squads (koyu / açık forma) of small FUT cards, half the capacity each (design/fifa Lobby).
 * Tapping an empty slot calls onSlot(team): join that side, or switch to it when already in the
 * match. No onSlot → slots aren't tappable. `cards` maps user id → card overall (match_cards).
 * Bench seats ("Yedekler", 0046) sit in a row under both sides; onBench joins one once the field is full.
 */
export function TeamRoster({ participants, capacity, benchSlots = 0, myId, cards = {}, onSlot, onBench, onPlayer }: {
  participants: Participant[]; capacity: number; benchSlots?: number; myId?: string; cards?: Record<string, number>;
  onSlot?: (team: 1 | 2) => void; onBench?: () => void; onPlayer?: (userId: string) => void;
}) {
  const shown = participants.filter((p) => p.status !== 'no_show');
  const active = shown.filter((p) => !p.bench);
  const bench = shown.filter((p) => p.bench);
  // Seats from before teams existed have no side: alternate them.
  const sideOf = (p: Participant, i: number): 1 | 2 => p.team ?? (i % 2 === 0 ? 1 : 2);
  const perSide = Math.ceil(capacity / 2);
  const iAmIn = shown.some((p) => p.person.id === myId);
  const fieldFull = active.length >= capacity;

  const card = (cell: ViewStyle) => (p: Participant) => {
    const meta = playerMeta(p.person);
    const who = publicName(p.person.firstName, p.person.lastName);
    const ovr = cards[p.person.id];
    const pos = p.person.positions?.[0] ? tr.card.positions[p.person.positions[0]] : '';
    return (
      <Pressable key={p.person.id} style={cell} disabled={!onPlayer} onPress={() => onPlayer?.(p.person.id)}
        accessibilityRole={onPlayer ? 'button' : undefined} accessibilityLabel={tr.match.playerA11y(who, [ovr, meta].filter(Boolean).join(' · '))}
        accessibilityHint={onPlayer ? tr.player.openA11y(who) : undefined}>
        <FutMini overall={ovr} pos={pos} initials={initials(p.person.firstName, p.person.lastName)} name={who} age={p.person.age} highlight={p.person.id === myId} avatar={p.person.avatar} />
      </Pressable>
    );
  };
  const slot = (cell: ViewStyle, key: string, tappable: boolean, label: string, short: string, onPress?: () => void) => (
    <Pressable key={key} style={cell} disabled={!tappable} onPress={onPress} accessibilityRole={tappable ? 'button' : undefined}
      accessibilityLabel={tappable ? label : tr.match.emptySlot}>
      <AngledBox cut="card" fill={tappable ? colors.slotBg : 'transparent'} stroke={tappable ? colors.accent : colors.borderStrong} strokeWidth={1.5} dashed
        style={[styles.card, { justifyContent: 'center', paddingTop: 0, paddingBottom: 8 }]}>
        {tappable ? (
          <>
            <Icon name="plus" size={18} color={colors.accent} />
            <T v="kicker" color={colors.accent} style={{ fontSize: 13, letterSpacing: 1 }}>{short}</T>
          </>
        ) : null}
      </AngledBox>
    </Pressable>
  );

  return (
    <View style={{ gap: space.md }}>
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
                {players.map(card(styles.cell))}
                {Array.from({ length: Math.max(0, perSide - players.length) }, (_, i) =>
                  slot(styles.cell, `e${i}`, !!onSlot && !mine, iAmIn ? tr.match.switchTeam(name) : tr.match.joinTeam(name),
                    iAmIn ? tr.match.slotSwitch : tr.match.slotJoin, () => onSlot?.(team)))}
              </View>
            </View>
          );
        })}
      </View>
      {benchSlots > 0 ? (
        <View style={{ gap: 6 }}>
          <View style={styles.head}>
            <T v="kicker" color={colors.text} style={{ fontSize: 13, letterSpacing: 1.5 }}>{tr.match.bench}</T>
            <T v="kicker" style={{ fontSize: 12, letterSpacing: 1 }}>{tr.match.benchCount(bench.length, benchSlots)}</T>
          </View>
          <View style={[styles.grid, { justifyContent: 'flex-start', columnGap: space.sm }]}>
            {bench.slice(0, benchSlots).map(card(styles.benchCell))}
            {/* Bench seats open once the field is full (reserve_seat sends the next player there). */}
            {Array.from({ length: Math.max(0, benchSlots - bench.length) }, (_, i) =>
              slot(styles.benchCell, `b${i}`, !!onBench && !iAmIn && fieldFull, tr.match.joinBench, tr.match.slotJoin, onBench))}
          </View>
          {!fieldFull ? <T v="small" style={{ fontSize: 12 }}>{tr.match.benchNote}</T> : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-start' },
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2, gap: 4 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 6 },
  // Two cards per side; a bench card is the same width (a quarter of the row, less the gaps).
  cell: { width: '47.5%' },
  benchCell: { width: '22.8%' },
  card: { height: SLOT_H, alignItems: 'center', paddingTop: 6 },
});
