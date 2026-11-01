-- add_pitch: address / pinned location / public pitches (0032), no SMS check (0034). Run with: supabase test db
begin;
select plan(14);

\set u2 '11111111-1111-4111-8111-000000000002'

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select throws_ok($$select public.add_pitch('Yeni Halı Saha', 'Yeşilyurt', 'Atatürk Cd. 5', '0422 111 22 33', false, false, 38.35, 38.30)$$,
  'invalid_phone', 'the phone must be +90 and 10 digits');
select throws_ok($$select public.add_pitch('Telefonsuz Saha', null, null, null, false, false, 38.35, 38.30)$$,
  'invalid_phone', 'a non-public pitch needs a phone');
select throws_ok($$select public.add_pitch('Uzak Saha', null, null, null, false, true, 51.5, -0.1)$$,
  'location_required', 'the pin must be in Türkiye');
select throws_ok($$insert into public.pitches (name, city, lat, lng, created_by, status) values ('Direkt', 'Malatya', 38.3, 38.3, '11111111-1111-4111-8111-000000000002', 'pending')$$,
  '42501', null, 'clients cannot insert pitches directly any more');
select lives_ok($$select public.add_pitch('Park Sahası', 'Battalgazi', 'İnönü Parkı içi', null, false, true, 38.36, 38.31)$$,
  'a public pitch needs no phone');
select lives_ok($$select public.add_pitch('Yeni Halı Saha', 'Yeşilyurt', 'Atatürk Cd. 5', '+905551112233', false, false, 38.35, 38.30)$$,
  'a phone is enough, no SMS code (0034)');
-- A pitch admin's "Saha ekle" adds and claims in one go (0071): a failed claim leaves no pitch behind.
select throws_ok($$select public.add_owned_pitch('Çift Saha', null, 'Adres 1', '+905551112244', false, false, 38.35, 38.30, null, array['A', 'a'])$$,
  'invalid_field_labels', 'a bad claim fails the whole add');
select lives_ok($$select public.add_owned_pitch('Sahibin Sahası', null, 'Adres 2', '+905551112255', true, false, 38.35, 38.30, 'not', array['A', 'B'])$$,
  'the pitch is added and claimed');
reset role;
reset request.jwt.claims;
select is((select (select count(*) from public.pitches where name = 'Çift Saha')::text || '/' || o.status || '/' || o.field_labels::text
             from public.pitch_owners o join public.pitches p on p.id = o.pitch_id where p.name = 'Sahibin Sahası' and o.user_id = :'u2'),
  '0/pending/{A,B}', 'no half-added pitch; the claim waits with its fields');
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
reset role;
reset request.jwt.claims;

select is((select status || '/' || phone_source || '/' || (phone_verified_at is not null)::text || '/' || address from public.pitches where name = 'Yeni Halı Saha'),
  'pending/user/false/Atatürk Cd. 5', 'added as pending, phone unverified until an admin calls');
select is((select is_public::text || '/' || coalesce(phone, '-') || '/' || lat::text from public.pitches where name = 'Park Sahası'),
  'true/-/38.36', 'public pitch stored at the pinned location');
select ok(not has_function_privilege('anon', 'public.add_pitch(text, text, text, text, boolean, boolean, float8, float8)', 'execute'), 'signed-out users cannot add pitches');

-- Approved public pitch: matches there are free and confirm at the threshold without a booking step.
update public.pitches set status = 'approved' where name = 'Park Sahası';
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
create temp table pm on commit drop as
  select public.create_match((select id from public.pitches where name = 'Park Sahası'), now() + interval '3 days', '5v5', 200000) as id;
reset role;
reset request.jwt.claims;
select is((select pitch_price_kurus from public.matches where id = (select id from pm)), 0, 'a public pitch is always free');
insert into public.participants (match_id, user_id, status)
select (select id from pm), ('11111111-1111-4111-8111-00000000000' || n)::uuid, 'reserved' from generate_series(3, 9) n;
select is(public.run_lifecycle_for_match((select id from pm))::text, 'confirmed', 'enough players confirms it directly (nobody to call)');

select * from finish();
rollback;
