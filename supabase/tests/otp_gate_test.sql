-- Sign-in OTP gate (0003, hardened in 0028). Run with: supabase test db
begin;
select plan(11);

select hasnt_function('public', 'otp_can_send', array['text', 'timestamp with time zone'], 'callers can no longer pass their own clock');
select ok(not has_function_privilege('anon', 'public.otp_clear(text)', 'execute'), 'signed-out users cannot clear a lockout');
select ok(not has_function_privilege('anon', 'public.otp_lockout_seconds(text)', 'execute'), 'lockout lookup is internal');
select ok(has_function_privilege('anon', 'public.otp_can_send(text)', 'execute'), 'the phone screen can still check before sending');

-- Wrong codes are counted by the verify-otp edge function (service role) only (0072).
select ok(not has_function_privilege('anon', 'public.otp_record_failure(text)', 'execute'), 'signed-out users cannot report failures');
select ok(not has_function_privilege('authenticated', 'public.otp_record_failure(text)', 'execute'), 'nor can signed-in ones');

set local role anon;
select throws_ok($$select public.otp_can_send('+90 532')$$, 'invalid_phone', 'junk numbers are refused');
set local role service_role;
select public.otp_record_failure('905320000003');
select public.otp_record_failure('905320000003');
select ok(public.otp_record_failure('905320000003') > 0, 'three wrong codes lock the number');
set local role anon;
select throws_ok($$select public.otp_can_send('905320000003')$$, 'otp_locked_out', 'a locked number cannot request another SMS');
reset role;

-- Signed in as user 2 (phone 905320000002): clearing someone else's lock does nothing.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select public.otp_clear('905320000003');
reset role;
reset request.jwt.claims;
select ok(exists (select 1 from public.otp_attempts where phone = '905320000003'), 'cannot clear another number');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select public.otp_clear('905320000003');
reset role;
reset request.jwt.claims;
select ok(not exists (select 1 from public.otp_attempts where phone = '905320000003'), 'a good sign-in clears your own number');

select * from finish();
rollback;
