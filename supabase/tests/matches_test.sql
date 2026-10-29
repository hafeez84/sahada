-- create_match (0001_init.sql) and list_matches (0004_matches.sql) — BUILD_PLAN Phase 3.
-- Run with: supabase test db
begin;
select plan(25);

-- Seeded users/pitches from supabase/seed.sql.
-- new_user = Tolga (trust=new), verified_user = Burak (trust=verified), female_user = Deniz,
-- male_user = Onur, kayisi = Kayısı Arena (partner pitch).
\set new_user '11111111-1111-4111-8111-000000000008'
\set verified_user '11111111-1111-4111-8111-000000000003'
\set female_user '11111111-1111-4111-8111-000000000009'
\set male_user '11111111-1111-4111-8111-000000000004'
\set kayisi '22222222-2222-4222-8222-000000000001'
-- own coordinates: matches Kayısı Arena's exactly, so haversine_m() against it is 0.
\set lat 38.3552
\set lng 38.3095

-- Fixtures below are created as the table owner (no RLS), then the tests run as `authenticated`.
-- IDs use an '88888888' prefix, distinct from seed.sql's '66666666'/'77777777' rows.
insert into public.matches (
  id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
  pitch_price_kurus, seat_price_kurus, service_fee_kurus, women_only, join_deadline, status
) values (
  '88888888-8888-4888-8888-000000000001', :'verified_user', :'kayisi',
  now() + interval '10 days', now() + interval '10 days 1 hour', '7v7', 14, 12, 280000, 20000, 1500, false,
  now() + interval '9 days 21 hours', 'open'
);

-- Same organizer and time, but at a pitch in another city.
insert into public.pitches (id, name, city, district, lat, lng, phone, indoor, pitch_count, is_partner, status) values
  ('88888888-8888-4888-8888-0000000000a1', 'Ankara Test Halı Saha', 'Ankara', 'Çankaya', 39.92, 32.85, '+903120000001', true, 1, false, 'approved');
insert into public.matches (
  id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
  pitch_price_kurus, seat_price_kurus, service_fee_kurus, women_only, join_deadline, status
) values (
  '88888888-8888-4888-8888-000000000002', :'verified_user', '88888888-8888-4888-8888-0000000000a1',
  now() + interval '10 days', now() + interval '10 days 1 hour', '7v7', 14, 12, 280000, 20000, 1500, false,
  now() + interval '9 days 21 hours', 'open'
);

-- A repeat of match 1 in its 24 h priority window (0071): Deniz played match 1, Onur did not.
insert into public.participants (match_id, user_id, status) values ('88888888-8888-4888-8888-000000000001', :'female_user', 'reserved');
insert into public.matches (
  id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
  pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status, repeat_of, priority_until
) values (
  '88888888-8888-4888-8888-000000000003', :'verified_user', :'kayisi',
  now() + interval '17 days', now() + interval '17 days 1 hour', '7v7', 14, 12, 280000, 20000, 1500,
  now() + interval '16 days 21 hours', 'open', '88888888-8888-4888-8888-000000000001', now() + interval '1 day'
);

-- ---------------------------------------------------------------- create_match
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000008","role":"authenticated"}';

-- create_match() is volatile and has side effects, so it must run exactly once: captured via
-- \gset into a psql variable rather than called inside a WHERE clause (which Postgres may
-- evaluate once per scanned row).
select public.create_match(:'kayisi'::uuid, now() + interval '2 days', '7v7', 280000) as new_match_id \gset

select is(
  (select capacity from public.matches where id = :'new_match_id'::uuid),
  14,
  'create_match sets capacity from the format'
);
select is(
  (select seat_price_kurus from public.matches where id = :'new_match_id'::uuid),
  20000,
  'seat price is ceil(pitch/capacity) rounded up to the next 5 TRY'
);
select is(
  (select min_players from public.matches where id = :'new_match_id'::uuid),
  12,
  'default min_players is capacity - 2'
);
select is(
  (select status from public.participants where match_id = :'new_match_id'::uuid and user_id = :'new_user'::uuid),
  'reserved',
  'the organizer gets their own reserved seat'
);

-- Any organizer may hold up to 10 open matches, but never two with overlapping times.
select throws_ok(
  $$select public.create_match('22222222-2222-4222-8222-000000000001'::uuid, now() + interval '2 days 30 minutes', '7v7', 280000)$$,
  'organizer_time_conflict',
  'an organizer cannot open a match overlapping one of their own'
);
select lives_ok(
  $$select public.create_match('22222222-2222-4222-8222-000000000001'::uuid, now() + interval '3 days', '7v7', 280000)$$,
  'a new-trust organizer can open a second match at another time'
);

-- Top the organizer up to 10 open matches (2 so far), then the 11th is refused.
reset role;
reset request.jwt.claims;
insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status)
  select :'new_user', :'kayisi', now() + make_interval(days => 20 + i), now() + make_interval(days => 20 + i, hours => 1),
    '7v7', 14, 12, 280000, 20000, 1500, now() + make_interval(days => 19 + i), 'open'
  from generate_series(1, 8) i;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000008","role":"authenticated"}';
select throws_ok(
  $$select public.create_match('22222222-2222-4222-8222-000000000001'::uuid, now() + interval '40 days', '7v7', 280000)$$,
  'organizer_limit_reached',
  'an organizer cannot hold more than 10 open matches'
);

select throws_ok(
  $$select public.create_match('22222222-2222-4222-8222-000000000001'::uuid, now() + interval '1 hour', '7v7', 280000)$$,
  'starts_too_soon',
  'a match cannot start before its own join deadline'
);

set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select throws_ok(
  $$select public.create_match('22222222-2222-4222-8222-000000000001'::uuid, now() + interval '2 days', '7v7', 280000, 60, null, 3, true)$$,
  'women_only_organizer',
  'only a female profile can organize a women-only match'
);

reset role;
reset request.jwt.claims;

-- ---------------------------------------------------------------- list_matches
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';

select ok(
  exists (select 1 from public.list_matches(:lat, :lng) m where (m ->> 'id') = '88888888-8888-4888-8888-000000000001'),
  'list_matches returns a future open match near the given coordinates'
);
select is(
  (select (m -> 'pitch' ->> 'distanceKm')::numeric from public.list_matches(:lat, :lng) m where (m ->> 'id') = '88888888-8888-4888-8888-000000000001'),
  0.0,
  'distance is computed from the caller''s own coordinates'
);
select ok(
  not exists (select 1 from public.list_matches(:lat, :lng, null, null, null, null, null, false, false, false) m where (m ->> 'id') = '66666666-6666-4666-8666-000000000003'),
  'a male caller never sees a women-only match'
);
select ok(
  exists (select 1 from public.list_matches(:lat, :lng, null, null, '6v6'::match_format_t) m where (m ->> 'id') = '66666666-6666-4666-8666-000000000002'),
  'the format filter keeps a matching match'
);
select ok(
  not exists (select 1 from public.list_matches(:lat, :lng, null, null, '6v6'::match_format_t) m where (m ->> 'id') = '88888888-8888-4888-8888-000000000001'),
  'the format filter excludes a non-matching match (7v7)'
);
-- Fırat Arena (match 2's pitch) is several km from the caller's coordinates (Kayısı Arena);
-- a match at the caller's own coordinates (match 88888888, 0 km away) stays visible either way.
select ok(
  not exists (select 1 from public.list_matches(:lat, :lng, null, null, null, 0.5::numeric) m where (m ->> 'id') = '66666666-6666-4666-8666-000000000002'),
  'a max-distance filter excludes a match past that radius'
);
select ok(
  exists (select 1 from public.list_matches(:lat, :lng, null, null, null, 0.5::numeric) m where (m ->> 'id') = '88888888-8888-4888-8888-000000000001'),
  'a max-distance filter keeps a match within that radius'
);

-- A public match in another city (0044): the map asks for every city, the list never shows it.
reset role;
insert into public.pitches (id, name, lat, lng, city) values ('22222222-2222-4222-8222-0000000000aa', 'İzmir Test Halı Saha', 38.42, 27.14, 'İzmir');
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players, pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline)
values ('88888888-8888-4888-8888-0000000000aa', '11111111-1111-4111-8111-000000000001', '22222222-2222-4222-8222-0000000000aa',
        now() + interval '2 days', now() + interval '2 days 1 hour', '5v5', 10, 8, 200000, 20000, 0, now() + interval '1 day');
set local role authenticated;
select ok(
  not exists (select 1 from public.list_matches(:lat, :lng) m where (m ->> 'id') = '88888888-8888-4888-8888-0000000000aa'),
  'the list only shows the caller''s own city'
);
select ok(
  exists (select 1 from public.list_matches(:lat, :lng, p_all_cities => true) m where (m ->> 'id') = '88888888-8888-4888-8888-0000000000aa'),
  'the map (p_all_cities) shows matches in other cities too'
);

-- The first-match gift line (0044) shows only while the caller's city has never had a match.
select ok(public.my_city_has_matches(), 'a city with matches does not offer the first-match gift');
reset role;
update public.profiles set city = 'Bayburt' where id = :'male_user';
set local role authenticated;
select ok(not public.my_city_has_matches(), 'a city that never had a match offers the first-match gift');
reset role;
update public.profiles set city = 'Malatya' where id = :'male_user';
set local role authenticated;

-- Onur (male_user) blocks Emre (organizer of match 1); list_matches must hide that organizer's match.
insert into public.blocks (blocker_id, blocked_id) values (:'male_user', '11111111-1111-4111-8111-000000000001');
select ok(
  not exists (select 1 from public.list_matches(:lat, :lng) m where (m ->> 'id') = '66666666-6666-4666-8666-000000000001'),
  'a blocked organizer''s match is excluded from list_matches'
);
select ok(
  not exists (select 1 from public.list_matches(:lat, :lng) m where (m ->> 'id') = '88888888-8888-4888-8888-000000000003'),
  'a repeat match in its priority window is hidden from someone who did not play the original'
);

reset role;
reset request.jwt.claims;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000009","role":"authenticated"}';

select ok(
  exists (select 1 from public.list_matches(:lat, :lng) m where (m ->> 'id') = '66666666-6666-4666-8666-000000000003'),
  'a female caller does see a women-only match'
);
select ok(
  exists (select 1 from public.list_matches(:lat, :lng) m where (m ->> 'id') = '88888888-8888-4888-8888-000000000003'),
  'and shown to a player of the original'
);

select ok(
  not exists (select 1 from public.list_matches(:lat, :lng) m where (m ->> 'id') = '88888888-8888-4888-8888-000000000002'),
  'a match at a pitch in another city is excluded'
);

select * from finish();
rollback;
