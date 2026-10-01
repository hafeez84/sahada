-- search_pitches / get_pitch (0018_search_pitches.sql). Run with: supabase test db
begin;
select plan(8);

insert into public.pitches (id, name, city, district, lat, lng, status, source, source_ref, indoor) values
  ('dddddddd-dddd-4ddd-8ddd-000000000001', 'Ankara Test Halı Saha', 'Ankara', 'Çankaya', 39.92, 32.85, 'unverified', 'overture', 'ov-ank', false),
  ('dddddddd-dddd-4ddd-8ddd-000000000002', 'Ayyıldız Kapalı Halı Saha', 'Malatya', 'Battalgazi', 38.37, 38.33, 'unverified', 'overture', 'ov-ayy', true);
insert into public.pitches (id, name, city, lat, lng, status, created_by) values
  ('dddddddd-dddd-4ddd-8ddd-000000000003', 'Benim Saham', 'Malatya', 38.35, 38.30, 'pending', '11111111-1111-4111-8111-000000000004'),
  ('dddddddd-dddd-4ddd-8ddd-000000000004', 'Başkasının Sahası', 'Malatya', 38.35, 38.30, 'pending', '11111111-1111-4111-8111-000000000001');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';

select ok(not exists (select 1 from public.search_pitches(38.3552, 38.3095) s where s ->> 'city' <> 'Malatya'), 'only pitches in my city');
select is((select s ->> 'name' from public.search_pitches(38.3552, 38.3095, 'ayyıldız') s limit 1), 'Ayyıldız Kapalı Halı Saha', 'name search finds the pitch');
select ok(exists (select 1 from public.search_pitches(38.3552, 38.3095, 'battalgazi') s where s ->> 'name' = 'Ayyıldız Kapalı Halı Saha'), 'district search works');
select ok(not exists (select 1 from public.search_pitches(38.3552, 38.3095, null, false, true) s where not (s ->> 'indoor')::boolean), 'indoor filter');
select ok(not exists (select 1 from public.search_pitches(38.3552, 38.3095, null, true) s where not (s ->> 'isPartner')::boolean), 'partner filter');
select ok(exists (select 1 from public.search_pitches(38.3552, 38.3095) s where s ->> 'name' = 'Benim Saham'), 'my own pending pitch is listed');
select ok(not exists (select 1 from public.search_pitches(38.3552, 38.3095) s where s ->> 'name' = 'Başkasının Sahası'), 'someone else''s pending pitch is not');
reset role;
reset request.jwt.claims;

select ok(not has_function_privilege('anon', 'public.search_pitches(float8, float8, text, boolean, boolean, int)', 'execute'), 'signed-out users cannot search');

select * from finish();
rollback;
