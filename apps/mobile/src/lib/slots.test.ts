import { istanbulDay, nextHour, slotsOnDay } from './slots';
import type { Slot } from './owner';

const at = (iso: string) => new Date(iso);
const slot = (id: string, field: string, start: string, matchId: string | null = null): Slot =>
  ({ id, field, startsAt: at(start), endsAt: new Date(at(start).getTime() + 3600e3), priceKurus: 240000, matchId });

describe('slots', () => {
  const now = at('2026-10-21T09:00:00Z'); // 12:00 Istanbul
  const slots = [
    slot('b', 'Saha 2', '2026-10-21T14:00:00Z'), // 17:00 today
    slot('a', 'Saha 1', '2026-10-21T14:00:00Z'),
    slot('c', 'Saha 1', '2026-10-21T15:00:00Z'),
    slot('d', 'Saha 1', '2026-10-21T21:30:00Z'), // 00:30 tomorrow in Istanbul
  ];

  it('uses the Istanbul day', () => {
    expect(istanbulDay(at('2026-10-21T21:30:00Z'))).toBe('2026-10-22');
  });
  it('lists a day sorted by time, then field', () => {
    expect(slotsOnDay(slots, 0, now).map((s) => s.id)).toEqual(['a', 'b', 'c']);
    expect(slotsOnDay(slots, 1, now).map((s) => s.id)).toEqual(['d']);
  });
  it('finds the free hour right after, on the same field', () => {
    expect(nextHour(slots, slots[1])?.id).toBe('c');
    expect(nextHour(slots, slots[0])).toBeUndefined();
    expect(nextHour([slots[1], { ...slots[2], matchId: 'm' }], slots[1])).toBeUndefined();
  });
});
