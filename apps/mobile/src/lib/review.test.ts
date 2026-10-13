// Store-review timing (review.tsx): an hour after a match I checked in to has ended.
jest.mock('./queries', () => ({}));
jest.mock('./auth', () => ({}));
jest.mock('expo-store-review', () => ({}));
import { reviewDue } from './review';
import type { Match } from './types';

const ME = 'me';
const match = (endsAt: string, status: string, who = ME) =>
  ({ endsAt: new Date(endsAt), participants: [{ person: { id: who }, status }] }) as unknown as Match;
const now = Date.parse('2026-10-13T21:00:00+03:00');

describe('reviewDue', () => {
  it('waits until an hour after the match I checked in to', () => {
    expect(reviewDue([match('2026-10-13T20:30:00+03:00', 'checked_in')], ME, now)).toBe(false);
    expect(reviewDue([match('2026-10-13T20:00:00+03:00', 'checked_in')], ME, now)).toBe(true);
  });
  it('ignores a match I missed and one only others attended', () => {
    expect(reviewDue([match('2026-10-13T18:00:00+03:00', 'no_show')], ME, now)).toBe(false);
    expect(reviewDue([match('2026-10-13T18:00:00+03:00', 'checked_in', 'someone')], ME, now)).toBe(false);
  });
});
