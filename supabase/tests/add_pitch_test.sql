-- add_pitch + phone_otps (0024), address / pinned location / public pitches (0032). Run with: supabase test db
begin;
select plan(13);

\set u2 '11111111-1111-4111-8111-000000000002'

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select throws_ok($$select public.add_pitch('Yeni Halı Saha', 'Yeşilyurt', 'Atatürk Cd. 5', '+905551112233', false, false, 38.35, 38.30)$$,
  'phone_not_verified', 'an unverified phone is refused');
select throws_ok($$select public.add_pitch('Telefonsuz Saha', null, null, null, false, false, 38.35, 38.30)$$,
  'invalid_phone', 'a non-public pitch needs a phone');
select throws_ok($$select public.add_pitch('Uzak Saha', null, null, null, false, true, 51.5, -0.1)$$,
  'location_required', 'the pin must be in Türkiye');
select throws_ok($$insert into public.pitches (name, city, lat, lng, created_by, status) values ('Direkt', 'Malatya', 38.3, 38.3, '11111111-1111-4111-8111-000000000002', 'pending')$$,
  '42501', null, 'clients cannot insert pitches directly any more');
select is((select count(*)::int from public.phone_otps), 0, 'clients cannot read the code log');
select lives_ok($$select public.add_pitch('Park Sahası', 'Battalgazi', 'İnönü Parkı içi', null, false, true, 38.36, 38.31)$$,
  'a public pitch needs no phone');
reset role;

-- What the Edge Function writes after a correct code.
insert into public.phone_otps (user_id, phone, verified_at) values (:'u2', '+905551112233', now());

set local role authenticated;
select lives_ok($$select public.add_pitch('Yeni Halı Saha', 'Yeşilyurt', 'Atatürk Cd. 5', '+905551112233', false, false, 38.35, 38.30)$$, 'verified phone: pitch added');
select throws_ok($$select public.add_pitch('İkinci Saha', null, null, '+905551112233', false, false, 38.35, 38.30)$$,
  'phone_not_verified', 'one verification adds one pitch');
reset role;
reset request.jwt.claims;

select is((select status || '/' || phone_source || '/' || (phone_verified_at is not null)::text || '/' || address from public.pitches where name = 'Yeni Halı Saha'),
  'pending/user/true/Atatürk Cd. 5', 'added as pending with a verified phone and the address');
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
