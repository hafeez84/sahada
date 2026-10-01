-- add_pitch + phone_otps (0024_pitch_phone_otp.sql). Run with: supabase test db
begin;
select plan(7);

\set u2 '11111111-1111-4111-8111-000000000002'

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select throws_ok($$select public.add_pitch('Yeni Halı Saha', 'Yeşilyurt', '+905551112233', false, 38.35, 38.30)$$,
  'phone_not_verified', 'an unverified phone is refused');
select throws_ok($$insert into public.pitches (name, city, lat, lng, created_by, status) values ('Direkt', 'Malatya', 38.3, 38.3, '11111111-1111-4111-8111-000000000002', 'pending')$$,
  '42501', null, 'clients cannot insert pitches directly any more');
select is((select count(*)::int from public.phone_otps), 0, 'clients cannot read the code log');
reset role;

-- What the Edge Function writes after a correct code.
insert into public.phone_otps (user_id, phone, verified_at) values (:'u2', '+905551112233', now());

set local role authenticated;
select lives_ok($$select public.add_pitch('Yeni Halı Saha', 'Yeşilyurt', '+905551112233', false, 38.35, 38.30)$$, 'verified phone: pitch added');
select throws_ok($$select public.add_pitch('İkinci Saha', null, '+905551112233', false, 38.35, 38.30)$$,
  'phone_not_verified', 'one verification adds one pitch');
reset role;
reset request.jwt.claims;

select is((select status || '/' || phone_source || '/' || (phone_verified_at is not null)::text from public.pitches where name = 'Yeni Halı Saha'),
  'pending/user/true', 'added as pending with a verified phone');
select ok(not has_function_privilege('anon', 'public.add_pitch(text, text, text, boolean, float8, float8)', 'execute'), 'signed-out users cannot add pitches');

select * from finish();
rollback;
