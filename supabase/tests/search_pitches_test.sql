-- search_pitches / get_pitch (0018_search_pitches.sql, lastMatch 0022, hidden-until-approved 0031). Run with: supabase test db
begin;
select plan(14);

insert into public.pitches (id, name, city, district, lat, lng, status, source, source_ref, indoor) values
  ('dddddddd-dddd-4ddd-8ddd-000000000001', 'Ankara Test Halı Saha', 'Ankara', 'Çankaya', 39.92, 32.85, 'unverified', 'overture', 'ov-ank', false),
  ('dddddddd-dddd-4ddd-8ddd-000000000002', 'Ayyıldız Kapalı Halı Saha', 'Malatya', 'Battalgazi', 38.37, 38.33, 'unverified', 'overture', 'ov-ayy', true);
insert into public.pitches (id, name, city, lat, lng, status, created_by) values
  ('dddddddd-dddd-4ddd-8ddd-000000000003', 'Benim Saham', 'Malatya', 38.35, 38.30, 'pending', '11111111-1111-4111-8111-000000000004'),
  ('dddddddd-dddd-4ddd-8ddd-000000000004', 'Başkasının Sahası', 'Malatya', 38.35, 38.30, 'pending', '11111111-1111-4111-8111-000000000001'),
  ('dddddddd-dddd-4ddd-8ddd-000000000005', 'Reddedilen Saham', 'Malatya', 38.35, 38.30, 'rejected', '11111111-1111-4111-8111-000000000004');
-- Added from Profil → Sahalarım, so it was also claimed by its creator.
insert into public.pitch_owners (pitch_id, user_id) values ('dddddddd-dddd-4ddd-8ddd-000000000005', '11111111-1111-4111-8111-000000000004');
-- get_pitch.lastMatch: the latest non-cancelled match at the pitch.
insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status) values
  ('11111111-1111-4111-8111-000000000001', 'dddddddd-dddd-4ddd-8ddd-000000000002', now() - interval '7 days', now() - interval '7 days' + interval '1 hour', '6v6', 12, 10, 240000, 20000, 0, now() - interval '8 days', 'played'),
  ('11111111-1111-4111-8111-000000000001', 'dddddddd-dddd-4ddd-8ddd-000000000002', now() + interval '2 days', now() + interval '2 days' + interval '1 hour', '5v5', 10, 8, 999900, 99990, 0, now() + interval '1 day', 'cancelled');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';

select ok(not exists (select 1 from public.search_pitches(38.3552, 38.3095) s where s ->> 'city' <> 'Malatya'), 'only pitches in my city');
select is((select s ->> 'name' from public.search_pitches(38.3552, 38.3095, 'ayyıldız') s limit 1), 'Ayyıldız Kapalı Halı Saha', 'name search finds the pitch');
select ok(exists (select 1 from public.search_pitches(38.3552, 38.3095, 'battalgazi') s where s ->> 'name' = 'Ayyıldız Kapalı Halı Saha'), 'district search works');
select ok(not exists (select 1 from public.search_pitches(38.3552, 38.3095, null, false, true) s where not (s ->> 'indoor')::boolean), 'indoor filter');
select ok(not exists (select 1 from public.search_pitches(38.3552, 38.3095, null, true) s where not (s ->> 'isPartner')::boolean), 'partner filter');
select ok(not exists (select 1 from public.search_pitches(38.3552, 38.3095) s where s ->> 'name' = 'Benim Saham'), 'even my own pending pitch is hidden until approved');
select is(public.get_pitch('dddddddd-dddd-4ddd-8ddd-000000000003', 38.3552, 38.3095), null, 'get_pitch hides it too');
select ok(not exists (select 1 from public.my_pitches(38.3552, 38.3095) s where s ->> 'name' = 'Reddedilen Saham'), 'a rejected pitch leaves Sahalarım too');
select ok(not exists (select 1 from public.pitches where id = 'dddddddd-dddd-4ddd-8ddd-000000000003'), 'and the table policy');
select throws_ok($$select public.create_match('dddddddd-dddd-4ddd-8ddd-000000000003', now() + interval '2 days', '5v5', 200000)$$,
  'pitch_not_available', 'no matches on an unapproved pitch, not even by its creator');
select ok(not exists (select 1 from public.search_pitches(38.3552, 38.3095) s where s ->> 'name' = 'Başkasının Sahası'), 'someone else''s pending pitch is not');
select is(public.get_pitch('dddddddd-dddd-4ddd-8ddd-000000000002', 38.3552, 38.3095) -> 'lastMatch',
  '{"format": "6v6", "pitchPriceKurus": 240000}'::jsonb, 'get_pitch returns the last non-cancelled match''s format and price');
select is(public.get_pitch('dddddddd-dddd-4ddd-8ddd-000000000001', 38.3552, 38.3095) -> 'lastMatch', 'null'::jsonb, 'no matches yet: lastMatch is null');
reset role;
reset request.jwt.claims;

select ok(not has_function_privilege('anon', 'public.search_pitches(float8, float8, text, boolean, boolean, int, numeric)', 'execute'), 'signed-out users cannot search');

select * from finish();
rollback;
