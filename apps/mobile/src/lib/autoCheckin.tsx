import { useEffect, useRef } from 'react';
import { Alert, AppState } from 'react-native';
import * as Location from 'expo-location';
import { useQueryClient } from '@tanstack/react-query';
import { tr } from '@/i18n/tr';
import { useAuthState } from './auth';
import { currentPosition } from './location';
import { supabase } from './supabase';
import { parseMatchRow } from './queries';
import type { Match } from './types';

const WINDOW = 30 * 60_000;

/** My confirmed matches whose check-in window is open now (30 min before to 30 min after kick-off) and where I'm not in yet. */
export const checkinDue = (matches: Match[], myId: string, now: number) =>
  matches.filter((m) => m.status === 'confirmed' && Math.abs(now - m.startsAt.getTime()) <= WINDOW
    && m.participants.some((p) => p.person.id === myId && p.status === 'reserved'));

/**
 * Mounted in the tabs: whenever the app opens or comes back to the front, check me in to a match whose
 * window is open, if location is already allowed and I'm at the pitch (check_in decides, 300 m; 0056).
 * Never asks for permission here; the match-day screen's "Buradayım" does. Foreground only.
 */
export function AutoCheckIn() {
  const auth = useAuthState();
  const myId = auth.status === 'ready' ? auth.session.user.id : undefined;
  const queryClient = useQueryClient();
  const running = useRef(false);

  useEffect(() => {
    if (!myId) return;
    const run = async () => {
      if (running.current) return;
      running.current = true;
      try {
        const perm = await Location.getForegroundPermissionsAsync();
        if (perm.status !== Location.PermissionStatus.GRANTED) return;
        const { data } = await supabase.rpc('my_matches', { p_lat: 0, p_lng: 0, p_upcoming: true });
        const due = checkinDue(((data ?? []) as Record<string, unknown>[]).map(parseMatchRow), myId, Date.now());
        if (!due.length) return;
        const pos = await currentPosition();
        if (!pos) return;
        for (const m of due) {
          const { data: result } = await supabase.rpc('check_in', { p_match_id: m.id, p_lat: pos.lat, p_lng: pos.lng });
          if (result === 'ok') {
            queryClient.invalidateQueries({ queryKey: ['match', m.id] });
            queryClient.invalidateQueries({ queryKey: ['my-matches'] });
            Alert.alert(tr.checkin.autoTitle, tr.checkin.autoBody(m.pitch.name));
          }
        }
      } catch {
        // Best effort: the match-day screen and the organizer's "Geldi" are the fallbacks.
      } finally {
        running.current = false;
      }
    };
    run();
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') run(); });
    return () => sub.remove();
  }, [myId, queryClient]);

  return null;
}
