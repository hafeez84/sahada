// Auto check-in timing (autoCheckin.tsx): confirmed, window open (±30 min around kick-off), my seat not yet checked in.
jest.mock('./queries', () => ({}));
jest.mock('./auth', () => ({}));
jest.mock('./supabase', () => ({}));
jest.mock('expo-location', () => ({}));
jest.mock('@/components', () => ({}));
jest.mock('react-native-safe-area-context', () => ({}));
import { checkinDue } from './autoCheckin';
import type { Match } from './types';

const ME = 'me';
const kickoff = Date.parse('2026-10-20T21:00:00+03:00');
const match = (status: string, mine: string, who = ME) =>
  ({ status, startsAt: new Date(kickoff), participants: [{ person: { id: who }, status: mine }] }) as unknown as Match;

describe('checkinDue', () => {
  it('opens 30 min before and closes 30 min after kick-off', () => {
    expect(checkinDue([match('confirmed', 'reserved')], ME, kickoff - 31 * 60_000)).toHaveLength(0);
    expect(checkinDue([match('confirmed', 'reserved')], ME, kickoff - 10 * 60_000)).toHaveLength(1);
    expect(checkinDue([match('confirmed', 'reserved')], ME, kickoff + 29 * 60_000)).toHaveLength(1);
    expect(checkinDue([match('confirmed', 'reserved')], ME, kickoff + 31 * 60_000)).toHaveLength(0);
  });
  it('skips unconfirmed matches, matches I am already in, and other people\'s seats', () => {
    expect(checkinDue([match('open', 'reserved')], ME, kickoff)).toHaveLength(0);
    expect(checkinDue([match('confirmed', 'checked_in')], ME, kickoff)).toHaveLength(0);
    expect(checkinDue([match('confirmed', 'reserved', 'someone')], ME, kickoff)).toHaveLength(0);
  });
});
