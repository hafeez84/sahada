import { useEffect, useState } from 'react';
import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { tr } from '@/i18n/tr';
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
      const { data, error } = await supabase
        .from('profiles')
        .select('id, birth_year, is_player')
        .eq('id', session.user.id)
        .is('deleted_at', null)
        .maybeSingle();
      // No birth year yet (profiles from before 0039): back to profile setup once to add it. Pitch admins
      // who don't play (10m) have none. A failed read (offline launch) is not "no profile": a returning
      // user must not be sent back through sign-up; the app's own screens show the offline state.
      const ready = !!error || (!!data && (data.birth_year != null || data.is_player === false));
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

/** Supabase Auth (Twilio Verify behind it) error → what to tell the user. A dropped connection is never a "wrong code". */
export function authErrorText(e: unknown, fallback: string): string {
  if (isAuthRetryableFetchError(e)) return tr.common.loadFailedBody;
  const { code = '', message = '' } = (e ?? {}) as { code?: string; message?: string };
  if (code.startsWith('over_') || /rate limit|max (send|check) attempts|6020[23]/i.test(message)) return tr.auth.otpRateLimited;
  if (code === 'otp_expired') return tr.auth.otpWrong;
  if (/invalid.*(phone|'to'|parameter)|60200|21211|21614/i.test(message)) return tr.auth.otpInvalidPhone;
  return fallback;
}

/** Server gate first (daily cap, lockout; SPEC §3, §9.3), then the SMS. The error to show, or null once sent. */
export async function sendOtp(e164: string): Promise<string | null> {
  const gate = await supabase.rpc('otp_can_send', { p_phone: e164 });
  if (gate.error) {
    const m = gate.error.message;
    // The lockout's hint is the seconds left (0028).
    return m.includes('otp_locked_out') ? tr.auth.otpLockedOut(Number(gate.error.hint) || 600) : m.includes('otp_daily_cap') ? tr.auth.otpDailyCap
      : m.includes('invalid_phone') ? tr.auth.phoneInvalid : tr.auth.otpSendFailed;
  }
  const { error } = await supabase.auth.signInWithOtp({ phone: e164 });
  return error ? authErrorText(error, tr.auth.otpSendFailed) : null;
}

/**
 * The sign-in code, checked by the verify-otp edge function (it owns the lockout, 0072). The session on
 * success; otherwise its error code (otp_wrong, otp_locked_out with the seconds left, over_* rate limits,
 * or network) for the screen to word.
 */
export async function verifyOtp(e164: string, token: string): Promise<{ session: Session | null; error: string; seconds: number }> {
  const { data, error } = await supabase.functions.invoke('verify-otp', { body: { phone: e164, token } });
  if (error) {
    const res = (error as { context?: Response }).context;
    const body = (res ? await res.json().catch(() => null) : null) as { error?: string; seconds?: number } | null;
    return { session: null, error: body?.error ?? 'network', seconds: body?.seconds ?? 0 };
  }
  const { data: set, error: setError } = await supabase.auth.setSession(data as { access_token: string; refresh_token: string });
  return { session: set.session, error: setError ? 'network' : '', seconds: 0 };
}

/** Sign out here and on the server; a failed server sign-out (offline, expired) still drops the stored session. */
export async function signOut() {
  await clearPush().catch(() => {});
  const { error } = await supabase.auth.signOut();
  if (error) await supabase.auth.signOut({ scope: 'local' });
}
