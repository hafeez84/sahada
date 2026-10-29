-- reserve_seat (0006_free_reserve.sql): free reservations, no payment row, guards unchanged.
-- Run with: supabase test db
begin;
select plan(11);

-- Seeded users/pitches from supabase/seed.sql.
-- organizer = Emre, other = Onur (male), female = Deniz, kayisi = partner pitch.
\set organizer '11111111-1111-4111-8111-000000000001'
\set other '11111111-1111-4111-8111-000000000004'
\set female '11111111-1111-4111-8111-000000000009'
\set kayisi '22222222-2222-4222-8222-000000000001'

-- ---------------------------------------------------------------- fixtures (as table owner)
-- match A: 5v5 (cap 10, min 8), a partner's posted hour (booked_hour, 10l), organizer + 7 already reserved -> 8/10.
-- One more reservation should hit min_players and flip the match to 'confirmed' immediately.
insert into public.matches (
  id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
  pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status, booked_hour
) values (
  '99999999-9999-4999-8999-000000000001', :'organizer', :'kayisi',
  now() + interval '1 day', now() + interval '1 day 1 hour', '5v5', 10, 8, 200000, 20000, 0,
  now() + interval '20 hours', 'open', true
);
insert into public.participants (match_id, user_id, status, is_organizer) values
  ('99999999-9999-4999-8999-000000000001', :'organizer', 'reserved', true),
  ('99999999-9999-4999-8999-000000000001', '11111111-1111-4111-8111-000000000002', 'reserved', false),
  ('99999999-9999-4999-8999-000000000001', '11111111-1111-4111-8111-000000000003', 'reserved', false),
  ('99999999-9999-4999-8999-000000000001', '11111111-1111-4111-8111-000000000005', 'reserved', false),
  ('99999999-9999-4999-8999-000000000001', '11111111-1111-4111-8111-000000000006', 'reserved', false),
  ('99999999-9999-4999-8999-000000000001', '11111111-1111-4111-8111-000000000007', 'reserved', false),
  ('99999999-9999-4999-8999-000000000001', '11111111-1111-4111-8111-000000000008', 'reserved', false),
  ('99999999-9999-4999-8999-000000000001', '11111111-1111-4111-8111-000000000010', 'reserved', false);

-- match B: already full (11/11) — deliberately excludes :other (Onur) so his reservation
-- attempt hits match_full rather than already_joined (only 12 seeded users exist total, so a
-- full-without-:other match tops out at 11).
insert into public.matches (
  id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
  pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status
) values (
  '99999999-9999-4999-8999-000000000002', :'organizer', :'kayisi',
  now() + interval '1 day', now() + interval '1 day 1 hour', '6v6', 11, 9, 216000, 20000, 0,
  now() + interval '20 hours', 'open'
);
insert into public.participants (match_id, user_id, status, is_organizer)
  select '99999999-9999-4999-8999-000000000002', u, 'reserved', (u = :'organizer'::uuid)
  from unnest(array[
    '11111111-1111-4111-8111-000000000001','11111111-1111-4111-8111-000000000002',
    '11111111-1111-4111-8111-000000000003','11111111-1111-4111-8111-000000000005',
    '11111111-1111-4111-8111-000000000006','11111111-1111-4111-8111-000000000007',
    '11111111-1111-4111-8111-000000000008','11111111-1111-4111-8111-000000000009',
    '11111111-1111-4111-8111-000000000010','11111111-1111-4111-8111-000000000011',
    '11111111-1111-4111-8111-000000000012']::uuid[]) as u;

-- match C: women-only, open seats.
insert into public.matches (
  id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
  pitch_price_kurus, seat_price_kurus, service_fee_kurus, women_only, join_deadline, status
) values (
  '99999999-9999-4999-8999-000000000003', :'female', :'kayisi',
  now() + interval '1 day', now() + interval '1 day 1 hour', '5v5', 10, 8, 200000, 20000, 0, true,
  now() + interval '20 hours', 'open'
);

-- match D: join deadline already passed.
insert into public.matches (
  id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
  pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status
) values (
  '99999999-9999-4999-8999-000000000004', :'organizer', :'kayisi',
  now() + interval '1 hour', now() + interval '2 hours', '5v5', 10, 8, 200000, 20000, 0,
  now() - interval '1 hour', 'open'
);

-- match E: open seats, organized by someone other than :organizer (Mert), so the block fixture
-- below doesn't also block :other from match A/B/D (all organized by :organizer).
insert into public.matches (
  id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
  pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status
) values (
  '99999999-9999-4999-8999-000000000005', '11111111-1111-4111-8111-000000000002', :'kayisi',
  now() + interval '1 day', now() + interval '1 day 1 hour', '5v5', 10, 8, 200000, 20000, 0,
  now() + interval '20 hours', 'open'
);
insert into public.blocks (blocker_id, blocked_id) values (:'other', '11111111-1111-4111-8111-000000000002');

-- ---------------------------------------------------------------- as Onur (male, 'other')
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';

select public.reserve_seat('99999999-9999-4999-8999-000000000001'::uuid) as new_participant_id \gset

select is(
  (select status::text from public.participants where id = :'new_participant_id'::uuid),
  'reserved',
  'reserve_seat reserves the seat immediately, no hold'
);
select is(
  (select count(*)::int from public.payments where participant_id = :'new_participant_id'::uuid),
  0,
  'reserve_seat creates no payment row'
);
select is(
  (select status::text from public.matches where id = '99999999-9999-4999-8999-000000000001'),
  'confirmed',
  'reaching min_players on a booked hour confirms the match immediately (no cron wait)'
);

select throws_ok(
  $$select public.reserve_seat('99999999-9999-4999-8999-000000000002'::uuid)$$,
  'match_full',
  'a full match cannot be reserved'
);
select throws_ok(
  $$select public.reserve_seat('99999999-9999-4999-8999-000000000001'::uuid)$$,
  'already_joined',
  'the same user cannot reserve the same match twice'
);
select throws_ok(
  $$select public.reserve_seat('99999999-9999-4999-8999-000000000003'::uuid)$$,
  'women_only',
  'a male caller cannot reserve a women-only match'
);
select throws_ok(
  $$select public.reserve_seat('99999999-9999-4999-8999-000000000004'::uuid)$$,
  'join_deadline_passed',
  'a match past its join deadline cannot be reserved'
);
select throws_ok(
  $$select public.reserve_seat('99999999-9999-4999-8999-000000000005'::uuid)$$,
  'blocked',
  'a caller blocked by the organizer cannot reserve'
);

-- ---------------------------------------------------------------- as Deniz (female)
reset role;
reset request.jwt.claims;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000009","role":"authenticated"}';

select ok(
  public.reserve_seat('99999999-9999-4999-8999-000000000003'::uuid) is not null,
  'a female caller can reserve a women-only match'
);

-- ---------------------------------------------------------------- a pitch-admin account (0071)
reset role;
update public.profiles set is_player = false where id = :'female';
set local role authenticated;
select throws_ok($$select public.reserve_seat('99999999-9999-4999-8999-000000000005'::uuid)$$,
  'player_required', 'a pitch-admin account (not a player) cannot take a seat');
select throws_ok($$select public.create_match('22222222-2222-4222-8222-000000000001'::uuid, now() + interval '2 days', '5v5', 200000)$$,
  'player_required', 'nor organize as a player');

select * from finish();
rollback;
