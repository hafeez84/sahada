import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { clearPush } from './push';

export type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  /** Signed in but ProfileSetup was never completed — onboarding must finish. */
  | { status: 'needsProfile'; session: Session }
  | { status: 'ready'; session: Session };

/**
 * Where the user belongs right now. A session alone is not enough: sign-up creates the auth
 * user at OTP time, so the profile row is what distinguishes a new user from a returning one.
 */
export function useAuthState(): AuthState {
  const [state, setState] = useState<AuthState>({ status: 'loading' });

  useEffect(() => {
    let active = true;

    const resolve = async (session: Session | null) => {
      if (!session) {
        if (active) setState({ status: 'signedOut' });
        return;
      }
      const { data } = await supabase
        .from('profiles')
        .select('id, birth_year, is_player')
        .eq('id', session.user.id)
        .is('deleted_at', null)
        .maybeSingle();
      // No birth year yet (profiles from before 0039): back to profile setup once to add it. Pitch admins
      // who don't play (10m) have none.
      const ready = !!data && (data.birth_year != null || data.is_player === false);
      if (active) setState({ status: ready ? 'ready' : 'needsProfile', session });
    };

    supabase.auth.getSession().then(({ data }) => resolve(data.session));
    // onAuthStateChange emits INITIAL_SESSION synchronously while subscribing, so the callback
    // can run before this component has finished mounting; defer it out of that window.
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      queueMicrotask(() => resolve(session));
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  return state;
}

// Where a link opened while signed out wanted to go; sign-in opens it once (module state, this launch only).
let pendingHref: string | undefined;
export const stashHref = (href: string) => { pendingHref = href; };
export const takeHref = () => { const h = pendingHref; pendingHref = undefined; return h; };

/** Sign out here and on the server; a failed server sign-out (offline, expired) still drops the stored session. */
export async function signOut() {
  await clearPush().catch(() => {});
  const { error } = await supabase.auth.signOut();
  if (error) await supabase.auth.signOut({ scope: 'local' });
}
