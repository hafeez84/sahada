// verify-otp (2026-11-01): the sign-in code is checked here, not by the app, so the lockout (SPEC §3:
// 3 wrong codes lock the number for 10 minutes) holds for every caller. A locked number is refused before
// its code is tried; a wrong code is counted here, and the app can no longer count failures for a number
// it doesn't own (0072 revokes otp_record_failure from clients). Returns the Auth session on success.
//
// Deploy: supabase functions deploy verify-otp --no-verify-jwt (signed-out callers; it checks its input).
import { createClient } from 'npm:@supabase/supabase-js@2';

const URL = Deno.env.get('SUPABASE_URL')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY')!;
const admin = createClient(URL, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json(405, { error: 'method' });
  const { phone, token } = (await req.json().catch(() => ({}))) as { phone?: string; token?: string };
  // The same number format as otp_can_send / otp_attempts: 90 + 10 digits.
  if (!/^90[0-9]{10}$/.test(phone ?? '') || !/^[0-9]{6}$/.test(token ?? '')) return json(400, { error: 'invalid_input' });

  const { data: locked } = await admin.rpc('otp_lockout_seconds', { p_phone: phone });
  if ((locked ?? 0) > 0) return json(429, { error: 'otp_locked_out', seconds: locked });

  const res = await fetch(`${URL}/auth/v1/verify`, {
    method: 'POST',
    headers: { apikey: ANON, 'content-type': 'application/json' },
    body: JSON.stringify({ type: 'sms', phone, token }),
  });
  const body = await res.json().catch(() => ({}));
  if (res.ok) {
    await admin.from('otp_attempts').delete().eq('phone', phone);
    return json(200, body);
  }
  // A rate limit or an Auth/SMS outage is not a wrong code and doesn't count toward the lockout.
  if (res.status === 429 || res.status >= 500) return json(res.status, { error: body.error_code ?? 'otp_failed' });
  const { data: seconds } = await admin.rpc('otp_record_failure', { p_phone: phone });
  return json(400, { error: (seconds ?? 0) > 0 ? 'otp_locked_out' : 'otp_wrong', seconds: seconds ?? 0 });
});
