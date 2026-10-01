-- suggest_pitch_phone (0019_pitch_phone_rating.sql). Run with: supabase test db
begin;
select plan(7);

\set yesil '22222222-2222-4222-8222-000000000003'
-- Seed match 5 is Mert's at Yeşil Vadi; add one by Emre at the same pitch.
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status) values
  ('eeeeeeee-eeee-4eee-8eee-000000000001', '11111111-1111-4111-8111-000000000001', :'yesil',
   now() + interval '9 days', now() + interval '9 days 1 hour', '7v7', 14, 12, 280000, 20000, 0, now() + interval '8 days', 'open');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select throws_ok($$select public.suggest_pitch_phone('66666666-6666-4666-8666-000000000005', '+904220000099')$$,
  'not_organizer', 'only the match organizer can correct the pitch phone');

set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select throws_ok($$select public.suggest_pitch_phone('66666666-6666-4666-8666-000000000005', '0422 000 00 99')$$,
  'invalid_phone', 'the number must be +90 and 10 digits');
select public.suggest_pitch_phone('66666666-6666-4666-8666-000000000005', '+904220000099');
reset role; reset request.jwt.claims;
select is((select (phone, phone_source, phone_verified_at is null)::text from public.pitches where id = :'yesil'),
  '(+904220000099,organizer,t)', 'one correction replaces the phone, still unverified');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select public.suggest_pitch_phone('eeeeeeee-eeee-4eee-8eee-000000000001', '+904220000099');
reset role; reset request.jwt.claims;
select ok((select phone_verified_at is not null from public.pitches where id = :'yesil'), 'a second organizer with the same number verifies it');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select public.suggest_pitch_phone('eeeeeeee-eeee-4eee-8eee-000000000001', '+904220000011');
reset role; reset request.jwt.claims;
select ok((select phone = '+904220000011' and phone_verified_at is null from public.pitches where id = :'yesil'), 'a different number resets verification');

update public.pitches set phone = '+905550000000', phone_source = 'owner' where id = :'yesil';
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select public.suggest_pitch_phone('66666666-6666-4666-8666-000000000005', '+904220000099');
reset role; reset request.jwt.claims;
select is((select phone from public.pitches where id = :'yesil'), '+905550000000', 'an owner phone is never overridden');

select ok(not has_function_privilege('anon', 'public.suggest_pitch_phone(uuid, text)', 'execute'), 'signed-out users cannot suggest');

select * from finish();
rollback;
