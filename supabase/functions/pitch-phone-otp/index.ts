// "Saha ekle": send / check an SMS code for the pitch's phone (SPEC §4, migration 0024).
// POST { action: 'send', phone } | { action: 'check', phone, code } with the user's JWT.
// Production uses Vonage Verify v2 — the same Vonage account as sign-in SMS. Credentials:
// VONAGE_API_KEY / VONAGE_API_SECRET from function env, else private.secrets (key → value, read via service_secret(), 0029).
// Locally PITCH_OTP_TEST_CODE (config.toml) skips the SMS and accepts that code.
import { createClient } from 'npm:@supabase/supabase-js@2';

const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false },
});
const testCode = Deno.env.get('PITCH_OTP_TEST_CODE');
const DAILY_SENDS = 5;
const CODE_TTL_MS = 15 * 60_000;

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const secret = async (name: string) =>
  Deno.env.get(name) ?? ((await admin.rpc('service_secret', { p_name: name })).data as string | null) ?? '';
let vonageAuth: Promise<string> | undefined;
const vonageVerify = async (path: string, body: unknown) => {
  vonageAuth ??= Promise.all([secret('VONAGE_API_KEY'), secret('VONAGE_API_SECRET')]).then(([k, s]) => `Basic ${btoa(`${k}:${s}`)}`);
  return fetch(`https://api.nexmo.com/v2/verify${path}`, {
    method: 'POST',
    headers: { Authorization: await vonageAuth, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
};

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  const jwt = req.headers.get('Authorization')?.replace(/^Bearer /, '') ?? '';
  const { data: { user } } = await admin.auth.getUser(jwt);
  if (!user) return json({ error: 'unauthorized' }, 401);

  const { action, phone, code } = await req.json().catch(() => ({}));
  if (typeof phone !== 'string' || !/^\+90[0-9]{10}$/.test(phone)) return json({ error: 'invalid_phone' }, 400);

  if (action === 'send') {
    const { count } = await admin.from('phone_otps').select('id', { count: 'exact', head: true })
      .eq('user_id', user.id).gte('sent_at', new Date(Date.now() - 86_400_000).toISOString());
    if ((count ?? 0) >= DAILY_SENDS) return json({ error: 'otp_limit' }, 429);
    let requestId: string | null = null;
    if (!testCode) {
      const res = await vonageVerify('', {
        brand: 'Sahada', code_length: 6, locale: 'tr-tr',
        workflow: [{ channel: 'sms', to: phone.slice(1) }],
      });
      if (!res.ok) {
        console.error('vonage send failed', res.status, await res.text());
        return json({ error: 'sms_failed' }, 502);
      }
      requestId = (await res.json()).request_id;
    }
    const { error } = await admin.from('phone_otps').insert({ user_id: user.id, phone, provider_ref: requestId });
    if (error) return json({ error: 'profile_required' }, 400);
    return json({ ok: true });
  }

  if (action === 'check') {
    if (typeof code !== 'string' || !/^[0-9]{4,10}$/.test(code)) return json({ error: 'wrong_code' }, 400);
    const { data: row } = await admin.from('phone_otps').select('id, provider_ref')
      .eq('user_id', user.id).eq('phone', phone).is('verified_at', null)
      .gte('sent_at', new Date(Date.now() - CODE_TTL_MS).toISOString())
      .order('sent_at', { ascending: false }).limit(1).maybeSingle();
    if (!row) return json({ error: 'code_expired' }, 400);
    // Vonage caps wrong attempts per request (then 410 Gone); only a 200 means the code matched.
    const ok = testCode
      ? code === testCode
      : !!row.provider_ref && (await vonageVerify(`/${row.provider_ref}`, { code })).ok;
    if (!ok) return json({ error: 'wrong_code' }, 400);
    await admin.from('phone_otps').update({ verified_at: new Date().toISOString() }).eq('id', row.id);
    return json({ ok: true });
  }

  return json({ error: 'unknown_action' }, 400);
});
