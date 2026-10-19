-- Pitch picker by live location (0055). Run with: supabase test db
begin;
select plan(4);

-- Mert's profile city is İstanbul, but he stands in Malatya.
insert into public.pitches (id, name, city, lat, lng, status, source, source_ref) values
  ('dddddddd-dddd-4ddd-8ddd-0000000000aa', 'Boğaziçi Test Halı Saha', 'İstanbul', 41.08, 29.05, 'unverified', 'overture', 'ov-ist');
update public.profiles set city = 'İstanbul' where id = '11111111-1111-4111-8111-000000000002';
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';

select ok((select count(*) from public.search_pitches(38.3552, 38.3095, p_near_km => 25) r where r ->> 'city' = 'Malatya') > 0,
  'near me: Malatya pitches show although my profile city is İstanbul');
select is((select count(*)::int from public.search_pitches(38.3552, 38.3095) r where r ->> 'city' = 'Malatya'), 0,
  'no location: only the profile city');
select is((select count(*)::int from public.search_pitches(41.0369, 28.985, p_near_km => 25) r where r ->> 'city' = 'Malatya'), 0,
  'pitches 25+ km away are left out');
select ok(exists (select 1 from public.search_pitches(38.3552, 38.3095, 'Boğaziçi', p_near_km => 25) r where r ->> 'city' = 'İstanbul'),
  'a typed search still finds pitches in my profile city, far away');

select * from finish();
rollback;
