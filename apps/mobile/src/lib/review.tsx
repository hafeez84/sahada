import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import * as StoreReview from 'expo-store-review';
import { useAuthState } from './auth';
import { useMyLocation } from './location';
import { useMyMatches } from './queries';
import { useOnce } from './seen';
import type { Match } from './types';

const HOUR = 3600_000;

/** An hour after a match I checked in to has ended (2 to 3 hours after kick-off). */
export const reviewDue = (matches: Match[], myId: string, now: number) =>
  matches.some((m) => now >= m.endsAt.getTime() + HOUR && m.participants.some((p) => p.person.id === myId && p.status === 'checked_in'));

/**
 * Mounted in the tabs: the system's store-rating sheet, once per device, the first time the app is
 * open after my first attended match. Custom review prompts are against Apple's rules (5.6.1), and
 * both stores cap how often the sheet really appears.
 */
export function ReviewPrompt() {
  const auth = useAuthState();
  const myId = auth.status === 'ready' ? auth.session.user.id : undefined;
  const [pending, markAsked] = useOnce('reviewAsked', !!myId);
  return pending && myId ? <ReviewWatch myId={myId} onAsked={markAsked} /> : null;
}

function ReviewWatch({ myId, onAsked }: { myId: string; onAsked: () => void }) {
  const { data: past, refetch } = useMyMatches(useMyLocation(), false);
  const asked = useRef(false);
  // People come back to the app hours after the match, so look again on every return.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') refetch(); });
    return () => sub.remove();
  }, [refetch]);
  useEffect(() => {
    if (asked.current || !past || !reviewDue(past, myId, Date.now())) return;
    asked.current = true;
    onAsked();
    StoreReview.hasAction().then((ok) => (ok ? StoreReview.requestReview() : undefined)).catch(() => {});
  }, [past, myId, onAsked]);
  return null;
}
