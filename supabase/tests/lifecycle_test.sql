-- run_lifecycle_for_match, confirm_booking, organizer_cancel_match — every row of the SPEC §5.3
-- state machine table. run_lifecycle_for_match takes p_now precisely so this doesn't need a real
-- clock. Run with: supabase test db
begin;
select plan(12);

-- Seeded users/pitches from supabase/seed.sql.
\set organizer '11111111-1111-4111-8111-000000000001'
\set kayisi '22222222-2222-4222-8222-000000000001'
\set nonpartner '22222222-2222-4222-8222-000000000003'
\set u2 '11111111-1111-4111-8111-000000000002'
\set u3 '11111111-1111-4111-8111-000000000003'
\set u4 '11111111-1111-4111-8111-000000000004'
\set u5 '11111111-1111-4111-8111-000000000005'
\set u6 '11111111-1111-4111-8111-000000000006'
\set u7 '11111111-1111-4111-8111-000000000007'
\set u8 '11111111-1111-4111-8111-000000000008'

-- All fixture matches: 5v5, capacity 10, min_players 8. IDs use an 'aaaaaaaa' prefix, distinct
-- from every other test file's fixture prefix.

-- 1: open, a partner's posted hour (booked_hour, 10l), about to hit threshold.
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status, booked_hour) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000001', :'organizer', :'kayisi',
   now() + interval '1 day', now() + interval '1 day 1 hour', '5v5', 10, 8, 200000, 20000, 0,
   now() + interval '20 hours', 'open', true);
insert into public.participants (match_id, user_id, status, is_organizer)
  select 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001', u, 'reserved', (u = :'organizer'::uuid)
  from unnest(array[:'organizer',:'u2',:'u3',:'u4',:'u5',:'u6',:'u7',:'u8']::uuid[]) as u;

-- 2: open, non-partner pitch, about to hit threshold.
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000002', :'organizer', :'nonpartner',
   now() + interval '1 day', now() + interval '1 day 1 hour', '5v5', 10, 8, 200000, 20000, 0,
   now() + interval '20 hours', 'open');
insert into public.participants (match_id, user_id, status, is_organizer)
  select 'aaaaaaaa-aaaa-4aaa-8aaa-000000000002', u, 'reserved', (u = :'organizer'::uuid)
  from unnest(array[:'organizer',:'u2',:'u3',:'u4',:'u5',:'u6',:'u7',:'u8']::uuid[]) as u;

-- 3: already in booking, organizer about to confirm.
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, booking_deadline, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000003', :'organizer', :'nonpartner',
   now() + interval '1 day', now() + interval '1 day 1 hour', '5v5', 10, 8, 200000, 20000, 0,
   now() + interval '20 hours', now() + interval '1 hour', 'booking');

-- 4: in booking, deadline already passed.
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, booking_deadline, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000004', :'organizer', :'nonpartner',
   now() + interval '1 day', now() + interval '1 day 1 hour', '5v5', 10, 8, 200000, 20000, 0,
   now() + interval '20 hours', now() - interval '1 minute', 'booking');

-- 5: open, join deadline passed, never filled.
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000005', :'organizer', :'kayisi',
   now() + interval '1 day', now() + interval '1 day 1 hour', '5v5', 10, 8, 200000, 20000, 0,
   now() - interval '1 minute', 'open');

-- 6/7/8: organizer_cancel_match at each of open/booking/confirmed.
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000006', :'organizer', :'kayisi',
   now() + interval '1 day', now() + interval '1 day 1 hour', '5v5', 10, 8, 200000, 20000, 0,
   now() + interval '20 hours', 'open'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000007', :'organizer', :'nonpartner',
   now() + interval '1 day', now() + interval '1 day 1 hour', '5v5', 10, 8, 200000, 20000, 0,
   now() + interval '20 hours', 'booking'),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000008', :'organizer', :'kayisi',
   now() + interval '1 day', now() + interval '1 day 1 hour', '5v5', 10, 8, 200000, 20000, 0,
   now() + interval '20 hours', 'confirmed');

-- 9: confirmed, already ended, enough checked in (ceil(8/2)=4).
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000009', :'organizer', :'kayisi',
   now() - interval '2 hours', now() - interval '1 hour', '5v5', 10, 8, 200000, 20000, 0,
   now() - interval '5 hours', 'confirmed');
insert into public.participants (match_id, user_id, status, is_organizer) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000009', :'organizer', 'checked_in', true),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000009', :'u2', 'checked_in', false),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000009', :'u3', 'checked_in', false),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000009', :'u4', 'checked_in', false),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000009', :'u5', 'reserved', false); -- never showed up

-- 10: confirmed, already ended, not enough checked in.
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000010', :'organizer', :'kayisi',
   now() - interval '2 hours', now() - interval '1 hour', '5v5', 10, 8, 200000, 20000, 0,
   now() - interval '5 hours', 'confirmed');
insert into public.participants (match_id, user_id, status, is_organizer) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000010', :'organizer', 'checked_in', true),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000010', :'u2', 'reserved', false),
  ('aaaaaaaa-aaaa-4aaa-8aaa-000000000010', :'u3', 'reserved', false);

-- ---------------------------------------------------------------- the 8 state-machine rows
select is(
  public.run_lifecycle_for_match('aaaaaaaa-aaaa-4aaa-8aaa-000000000001'),
  'confirmed'::match_status_t,
  'open + threshold reached + booked hour -> confirmed'
);
select is(
  public.run_lifecycle_for_match('aaaaaaaa-aaaa-4aaa-8aaa-000000000002'),
  'booking'::match_status_t,
  'open + threshold reached + non-partner pitch -> booking'
);
select isnt(
  (select booking_deadline from public.matches where id = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000002'),
  null,
  'entering booking sets a booking_deadline'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select public.confirm_booking('aaaaaaaa-aaaa-4aaa-8aaa-000000000003', 'Emre Aydın');
reset role;
reset request.jwt.claims;
select is(
  (select status from public.matches where id = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000003'),
  'confirmed'::match_status_t,
  'booking + organizer confirms -> confirmed'
);

select is(
  public.run_lifecycle_for_match('aaaaaaaa-aaaa-4aaa-8aaa-000000000004'),
  'cancelled'::match_status_t,
  'booking + booking_deadline passed -> cancelled'
);
select is(
  public.run_lifecycle_for_match('aaaaaaaa-aaaa-4aaa-8aaa-000000000005'),
  'cancelled'::match_status_t,
  'open + join_deadline passed under threshold -> cancelled'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select public.organizer_cancel_match('aaaaaaaa-aaaa-4aaa-8aaa-000000000006', 'change of plans');
select public.organizer_cancel_match('aaaaaaaa-aaaa-4aaa-8aaa-000000000007', 'change of plans');
select public.organizer_cancel_match('aaaaaaaa-aaaa-4aaa-8aaa-000000000008', 'change of plans');
reset role;
reset request.jwt.claims;
select is(
  (select status from public.matches where id = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000006'),
  'cancelled'::match_status_t, 'organizer cancels an open match -> cancelled'
);
select is(
  (select status from public.matches where id = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000007'),
  'cancelled'::match_status_t, 'organizer cancels a booking match -> cancelled'
);
select is(
  (select status from public.matches where id = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000008'),
  'cancelled'::match_status_t, 'organizer cancels a confirmed match -> cancelled'
);

select is(
  public.run_lifecycle_for_match('aaaaaaaa-aaaa-4aaa-8aaa-000000000009'),
  'played'::match_status_t,
  'confirmed + ended + enough checked in -> played'
);
select is(
  (select status from public.participants where match_id = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000009' and user_id = :'u5'::uuid),
  'no_show'::participant_status_t,
  'a reserved player who never checked in becomes no_show when the match plays'
);
select is(
  public.run_lifecycle_for_match('aaaaaaaa-aaaa-4aaa-8aaa-000000000010'),
  'disputed'::match_status_t,
  'confirmed + ended + not enough checked in -> disputed'
);

select * from finish();
rollback;
