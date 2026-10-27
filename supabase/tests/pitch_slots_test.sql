-- Posted hours and booking them (0061). Run with: supabase test db
begin;
select plan(32);

\set emre  '11111111-1111-4111-8111-000000000001'
\set mert  '11111111-1111-4111-8111-000000000002'
\set burak '11111111-1111-4111-8111-000000000003'
\set onur  '11111111-1111-4111-8111-000000000004'
\set selim '11111111-1111-4111-8111-000000000005'
\set can   '11111111-1111-4111-8111-000000000006'
\set kuzey '22222222-2222-4222-8222-000000000002'
\set vadi  '22222222-2222-4222-8222-000000000003'

-- Mert runs Kuzey Park (partner, fields "Saha 1", "Saha 2") and Yeşil Vadi (not a partner).
delete from public.pitch_owners;
update public.pitches set field_labels = '{}', pitch_count = 2, is_partner = true where id = :'kuzey';
insert into public.pitch_owners (pitch_id, user_id, status, role, verified_at) values
  (:'kuzey', :'mert', 'verified', 'sahip', now()), (:'vadi', :'mert', 'verified', 'sahip', now());
create temp table t as select date_trunc('hour', now()) + interval '10 days' as h, date_trunc('hour', now()) + interval '6 hours' as soon;
grant select on t to authenticated;

-- ---------------------------------------------------------------- posting
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select is(public.post_slots(:'kuzey', (select jsonb_build_array(
    jsonb_build_object('field', 'Saha 1', 'startsAt', h, 'priceKurus', 240000),
    jsonb_build_object('field', 'Saha 1', 'startsAt', h + interval '1 hour', 'priceKurus', 260000),
    jsonb_build_object('field', 'Saha 2', 'startsAt', h, 'priceKurus', 240000),
    jsonb_build_object('field', 'Saha 2', 'startsAt', h + interval '1 hour', 'priceKurus', 240000),
    jsonb_build_object('field', 'Saha 2', 'startsAt', h + interval '2 hours', 'priceKurus', 240000),
    jsonb_build_object('field', 'Saha 1', 'startsAt', soon, 'priceKurus', 200000),
    jsonb_build_object('field', 'Saha 2', 'startsAt', soon, 'priceKurus', 200000)) from t)), 7, 'owner posts hours');
select throws_ok($$select public.post_slots('22222222-2222-4222-8222-000000000002', (select jsonb_build_array(jsonb_build_object('field', 'Saha 1', 'startsAt', h, 'priceKurus', 1)) from t))$$,
  'P0001', 'slot_overlap', 'the same hour twice is refused');
select throws_ok($$select public.post_slots('22222222-2222-4222-8222-000000000002', (select jsonb_build_array(jsonb_build_object('field', 'Saha 1', 'startsAt', h + interval '30 minutes', 'priceKurus', 1)) from t))$$,
  'P0001', 'invalid_time', 'hours start on the hour');
select throws_ok($$select public.post_slots('22222222-2222-4222-8222-000000000002', (select jsonb_build_array(jsonb_build_object('field', 'Saha 9', 'startsAt', h + interval '3 hours', 'priceKurus', 1)) from t))$$,
  'P0001', 'invalid_field', 'unknown field');
select is(public.post_slots('22222222-2222-4222-8222-000000000003', (select jsonb_build_array(jsonb_build_object('field', 'Saha 1', 'startsAt', h, 'priceKurus', 1)) from t)),
  1, 'any managed pitch posts hours, Partner or not (0066)');
select throws_ok($$select public.create_match('22222222-2222-4222-8222-000000000002', (select h from t), '7v7', 240000, p_as_owner => true, p_field_label => 'Saha 2')$$,
  'P0001', 'slot_posted', 'an owner match cannot sit on a free posted hour without using it');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000005","role":"authenticated"}';
select throws_ok($$select public.post_slots('22222222-2222-4222-8222-000000000002', (select jsonb_build_array(jsonb_build_object('field', 'Saha 1', 'startsAt', h + interval '5 hours', 'priceKurus', 1)) from t))$$,
  'P0001', 'not_owner', 'players cannot post hours');

-- ---------------------------------------------------------------- booking
-- Hour ids as the app had them on screen (a booked hour is hidden from other players by RLS).
reset role;
create temp table sl as select id, field_label, starts_at from public.pitch_slots where pitch_id = :'kuzey';
grant select on sl to authenticated;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select lives_ok($$select public.create_match('22222222-2222-4222-8222-000000000002', now(), '7v7', 1,
  p_slot_ids => (select array_agg(id) from sl, t where field_label = 'Saha 1' and starts_at = t.h))$$, 'player books a posted hour');
reset role;
create temp table bm as select * from public.matches where organizer_id = :'emre' and booked_hour;
select is((select (pitch_price_kurus, field_label, fill_by = starts_at - interval '12 hours')::text from bm), '(240000,"Saha 1",t)',
  'price, field and the 12 h fill deadline come from the hour');
select is((select count(*)::int from public.pitch_slots where match_id = (select id from bm)), 1, 'the hour is taken');
select is((select count(*)::int from public.notifications where user_id = :'mert' and type = 'hour_booked'), 1, 'the owner is told');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select throws_ok($$select public.create_match('22222222-2222-4222-8222-000000000002', now(), '7v7', 1,
  p_slot_ids => (select array_agg(id) from sl, t where field_label = 'Saha 1' and starts_at = t.h))$$,
  'P0001', 'slot_taken', 'a booked hour cannot be booked again');
select throws_ok($$select public.create_match('22222222-2222-4222-8222-000000000002', now(), '7v7', 1, p_duration_minutes => 120,
  p_slot_ids => (select array_agg(id) from sl, t where field_label = 'Saha 1' and starts_at = t.h + interval '1 hour'))$$,
  'P0001', 'invalid_duration', '120 minutes need two hours');
select lives_ok($$select public.create_match('22222222-2222-4222-8222-000000000002', now(), '7v7', 1, p_duration_minutes => 120,
  p_slot_ids => (select array_agg(id) from sl, t where field_label = 'Saha 2' and starts_at in (t.h, t.h + interval '1 hour')))$$,
  'two consecutive hours make a 120-minute match');
select throws_ok($$select public.create_match('22222222-2222-4222-8222-000000000002', now(), '7v7', 1,
  p_slot_ids => (select array_agg(id) from sl, t where field_label = 'Saha 1' and starts_at = t.soon))$$,
  'P0001', 'slot_too_soon', 'under 12 h an hour cannot be filled seat by seat');
select lives_ok($$select public.create_match('22222222-2222-4222-8222-000000000002', now(), '7v7', 1, p_deadline_hours => 1, p_kadro_bende => true,
  p_slot_ids => (select array_agg(id) from sl, t where field_label = 'Saha 1' and starts_at = t.soon))$$,
  'Kadro bende takes an hour under 12 h away');
reset role;
select is((select status::text from public.matches where organizer_id = :'burak' and kadro_bende), 'confirmed', 'Kadro bende is confirmed at once');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000006","role":"authenticated"}';
select throws_ok($$select public.create_match('22222222-2222-4222-8222-000000000002', now(), '7v7', 1, p_deadline_hours => 1, p_kadro_bende => true,
  p_slot_ids => (select array_agg(id) from sl, t where field_label = 'Saha 2' and starts_at = t.soon))$$,
  'P0001', 'kadro_bende_not_eligible', 'Kadro bende needs 2 played and 80% show-up');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select lives_ok($$select public.create_match('22222222-2222-4222-8222-000000000002', now(), '7v7', 1,
  p_slot_ids => (select array_agg(id) from sl, t where field_label = 'Saha 2' and starts_at = t.h + interval '2 hours'))$$,
  'a new account books one hour');
select throws_ok($$select public.create_match('22222222-2222-4222-8222-000000000002', now(), '7v7', 1,
  p_slot_ids => (select array_agg(id) from sl, t where field_label = 'Saha 1' and starts_at = t.h + interval '1 hour'))$$,
  'P0001', 'booking_limit', 'a new account holds one booked hour at a time');
reset role;

-- ---------------------------------------------------------------- lifecycle, moving, owner side
select is(public.run_lifecycle_for_match((select id from bm), (select fill_by from bm) + interval '1 minute'), 'cancelled'::match_status_t,
  'not full by the fill deadline: cancelled');
select is((select match_id from public.pitch_slots, t where pitch_id = :'kuzey' and field_label = 'Saha 1' and starts_at = t.h), null, 'the hour returns to the pitch');
select throws_ok($$update public.matches set starts_at = starts_at + interval '1 hour', ends_at = ends_at + interval '1 hour' where organizer_id = '11111111-1111-4111-8111-000000000004' and booked_hour$$,
  'P0001', 'booked_hour', 'a booked hour cannot be moved');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select public.owner_cancel_booking((select id from public.matches where organizer_id = :'onur' and booked_hour), 'double_booked');
select public.owner_cancel_booking((select id from public.matches where organizer_id = :'burak' and booked_hour and not kadro_bende), 'double_booked');
reset role;
select is((select is_partner from public.pitches where id = :'kuzey'), false, 'two double bookings in 30 days pause the Partner badge');

-- A partner's unposted hour goes through the call step.
update public.pitches set is_partner = true where id = :'kuzey';
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status) values
  ('abababab-abab-4bab-8bab-000000000001', :'selim', :'kuzey', now() + interval '8 days', now() + interval '8 days 1 hour',
   '5v5', 10, 6, 200000, 20000, 0, now() + interval '7 days', 'open');
insert into public.participants (match_id, user_id, status)
  select 'abababab-abab-4bab-8bab-000000000001', u, 'reserved'
  from unnest(array[:'emre', :'mert', :'burak', :'onur', :'selim', :'can']::uuid[]) u;
select is(public.run_lifecycle_for_match('abababab-abab-4bab-8bab-000000000001'), 'booking'::match_status_t,
  'an unposted hour at a partner pitch needs the call');

-- Owner screens and "Geldi" by the owner (a match at his pitch starting in 10 minutes).
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status) values
  ('abababab-abab-4bab-8bab-000000000002', :'selim', :'kuzey', now() + interval '10 minutes', now() + interval '70 minutes',
   '5v5', 10, 6, 200000, 20000, 0, now() - interval '1 hour', 'confirmed');
insert into public.participants (id, match_id, user_id, status) values
  ('acbcacbc-acbc-4cbc-8cbc-000000000001', 'abababab-abab-4bab-8bab-000000000002', :'can', 'reserved');
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select ok(jsonb_array_length(public.owner_week(:'kuzey') -> 'slots') >= 1, 'owner sees the week''s hours');
select is(jsonb_array_length(public.owner_match('abababab-abab-4bab-8bab-000000000002') -> 'players'), 1, 'owner sees the players');
select lives_ok($$select public.organizer_mark_arrival('acbcacbc-acbc-4cbc-8cbc-000000000001', true)$$, 'owner marks Geldi');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select throws_ok($$select public.owner_match('abababab-abab-4bab-8bab-000000000002')$$, 'P0001', 'not_owner', 'players cannot open the owner view');
-- AI import gate (0064): owners only, 20 a day.
select throws_ok($$select public.owner_import_start('22222222-2222-4222-8222-000000000002')$$, 'P0001', 'not_owner', 'players cannot import');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select is(public.owner_import_start(:'kuzey'), array['Saha 1', 'Saha 2'], 'owner import returns the field names');
reset role;
insert into public.events (user_id, type) select :'mert', 'ai_import' from generate_series(1, 19);
set local role authenticated;
select throws_ok($$select public.owner_import_start('22222222-2222-4222-8222-000000000002')$$, 'P0001', 'import_limit', '20 imports a day');
reset role;

select * from finish();
rollback;
