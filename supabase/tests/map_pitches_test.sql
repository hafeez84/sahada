-- Keşfet map across Türkiye (0059). Run with: supabase test db
begin;
select plan(6);

-- Two pitches 50 m apart near Ankara and one rejected pitch, next to the Malatya seed pitches.
insert into public.pitches (id, name, city, lat, lng, status, source, source_ref) values
  ('dddddddd-dddd-4ddd-8ddd-0000000000b1', 'Kadıköy Test 1', 'İstanbul', 39.1230, 32.5430, 'unverified', 'overture', 'ov-k1'),
  ('dddddddd-dddd-4ddd-8ddd-0000000000b2', 'Kadıköy Test 2', 'İstanbul', 39.1234, 32.5434, 'unverified', 'overture', 'ov-k2'),
  ('dddddddd-dddd-4ddd-8ddd-0000000000b3', 'Kadıköy Rejected', 'İstanbul', 39.1250, 32.5450, 'rejected', 'overture', 'ov-k3');
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';

-- All of Türkiye, zoomed out: the two test pitches share a 0.5° cell.
select is((select sum(n)::int from public.map_pitches(35.8, 25.6, 42.2, 44.9, 0.5, 38.3552, 38.3095)),
  (select count(*)::int from public.pitches where status in ('approved', 'unverified')),
  'zoomed out: every listed pitch is counted once, in some cell');
select ok(exists (select 1 from public.map_pitches(35.8, 25.6, 42.2, 44.9, 0.5, 38.3552, 38.3095) where n >= 2 and pitch is null),
  'a busy cell is a count bubble without pitch details');
select is((select n from public.map_pitches(39.12, 32.54, 39.13, 32.55, 0.5, 38.3552, 38.3095)), 2,
  'the two test pitches group into one bubble');
-- Zoomed in: one row per pitch with its card details; rejected pitches never show.
select is((select count(*)::int from public.map_pitches(39.12, 32.54, 39.13, 32.55, 0, 38.3552, 38.3095)), 2,
  'cell 0: one row per pitch, the rejected one left out');
select ok((select bool_and(pitch ->> 'name' like 'Kadıköy Test%' and n = 1) from public.map_pitches(39.12, 32.54, 39.13, 32.55, 0, 38.3552, 38.3095)),
  'single pitches carry pitch_json');
select is((select count(*)::int from public.map_pitches(40.0, 30.0, 40.1, 30.1, 0, 38.3552, 38.3095)), 0,
  'nothing outside the visible area');

select * from finish();
rollback;
