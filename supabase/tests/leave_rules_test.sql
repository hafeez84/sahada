-- Stricter leaving (0062): grace, after-deadline strikes, forgiveness, 7-day pause. Run with: supabase test db
begin;
select plan(16);

\set emre  '11111111-1111-4111-8111-000000000001'
\set mert  '11111111-1111-4111-8111-000000000002'
\set burak '11111111-1111-4111-8111-000000000003'
\set onur  '11111111-1111-4111-8111-000000000004'
\set selim '11111111-1111-4111-8111-000000000005'
\set can   '11111111-1111-4111-8111-000000000006'
\set kaan  '11111111-1111-4111-8111-000000000007'
\set tolga '11111111-1111-4111-8111-000000000008'
\set deniz '11111111-1111-4111-8111-000000000009'
\set ali   '11111111-1111-4111-8111-000000000010'
\set umut  '11111111-1111-4111-8111-000000000011'
\set eren  '11111111-1111-4111-8111-000000000012'
\set vadi  '22222222-2222-4222-8222-000000000003'

-- M: in 3 days. L: in 10 h. S: in 2 h, join deadline passed. R: in 20 h (refill by a new join).
-- B: in 20 h, full with a bench player. P: last week, Can didn't come.
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status, bench_slots) values
  ('acacacac-acac-4cac-8cac-000000000001', :'emre', :'vadi', now() + interval '3 days', now() + interval '3 days 1 hour', '5v5', 10, 6, 200000, 20000, 0, now() + interval '69 hours', 'open', 0),
  ('acacacac-acac-4cac-8cac-000000000002', :'emre', :'vadi', now() + interval '10 hours', now() + interval '11 hours', '5v5', 10, 6, 200000, 20000, 0, now() + interval '7 hours', 'open', 0),
  ('acacacac-acac-4cac-8cac-000000000003', :'emre', :'vadi', now() + interval '2 hours', now() + interval '3 hours', '5v5', 10, 6, 200000, 20000, 0, now() - interval '10 minutes', 'confirmed', 0),
  ('acacacac-acac-4cac-8cac-000000000004', :'emre', :'vadi', now() + interval '20 hours', now() + interval '21 hours', '5v5', 10, 6, 200000, 20000, 0, now() + interval '17 hours', 'open', 0),
  ('acacacac-acac-4cac-8cac-000000000005', :'mert', :'vadi', now() + interval '20 hours', now() + interval '21 hours', '5v5', 10, 6, 200000, 20000, 0, now() + interval '17 hours', 'confirmed', 1),
  ('acacacac-acac-4cac-8cac-000000000006', :'emre', :'vadi', now() - interval '7 days', now() - interval '7 days' + interval '1 hour', '5v5', 10, 6, 200000, 20000, 0, now() - interval '7 days 3 hours', 'played', 0);
insert into public.participants (id, match_id, user_id, status, created_at, bench) values
  ('adadadad-adad-4dad-8dad-000000000001', 'acacacac-acac-4cac-8cac-000000000001', :'onur',  'reserved', now(), false),
  ('adadadad-adad-4dad-8dad-000000000002', 'acacacac-acac-4cac-8cac-000000000001', :'burak', 'reserved', now() - interval '1 hour', false),
  ('adadadad-adad-4dad-8dad-000000000003', 'acacacac-acac-4cac-8cac-000000000002', :'selim', 'reserved', now() - interval '2 hours', false),
  ('adadadad-adad-4dad-8dad-000000000004', 'acacacac-acac-4cac-8cac-000000000003', :'can',   'reserved', now() - interval '3 hours', false),
  ('adadadad-adad-4dad-8dad-000000000005', 'acacacac-acac-4cac-8cac-000000000004', :'kaan',  'reserved', now() - interval '2 hours', false),
  ('adadadad-adad-4dad-8dad-000000000006', 'acacacac-acac-4cac-8cac-000000000006', :'can',   'no_show',  now() - interval '8 days', false);
insert into public.participants (match_id, user_id, status, created_at, bench)
  select 'acacacac-acac-4cac-8cac-000000000005', u, 'reserved', now() - interval '2 hours', false
  from unnest(array[:'mert', :'emre', :'burak', :'onur', :'selim', :'deniz', :'umut', :'kaan', :'tolga']::uuid[]) u;
insert into public.participants (id, match_id, user_id, status, created_at, bench) values
  ('adadadad-adad-4dad-8dad-000000000007', 'acacacac-acac-4cac-8cac-000000000005', :'ali',  'reserved', now() - interval '2 hours', false),
  ('adadadad-adad-4dad-8dad-000000000008', 'acacacac-acac-4cac-8cac-000000000005', :'eren', 'reserved', now() - interval '1 hour', true);

set local role authenticated;
-- Grace: joined just now, 3 days ahead.
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select is((select (refundable, grace)::text from public.preview_cancel('adadadad-adad-4dad-8dad-000000000001')), '(t,t)', 'within 30 min of joining: free (grace)');
select is(public.cancel_seat('adadadad-adad-4dad-8dad-000000000001'), 'refund', 'grace leave is free');
-- Under 24 h, before the deadline: late, not a strike.
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000005","role":"authenticated"}';
select is((select (refundable, counts_as_no_show)::text from public.preview_cancel('adadadad-adad-4dad-8dad-000000000003')), '(f,f)', 'under 24 h before the deadline: late, not a no-show');
-- After the deadline: counts as a no-show; with last week's no-show that is 2 strikes.
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000006","role":"authenticated"}';
select is((select counts_as_no_show from public.preview_cancel('adadadad-adad-4dad-8dad-000000000004')), true, 'after the deadline: counts as a no-show');
select is(public.cancel_seat('adadadad-adad-4dad-8dad-000000000004'), 'late_no_refund', 'very late leave is late');
reset role;
select is((select count(*)::int from public.events where user_id = :'can' and type = 'very_late_cancel'), 1, 'logged as very late');
select ok((select paused_until > now() + interval '6 days' from public.profiles where id = :'can'), '2 strikes in 30 days: paused 7 days');
select is((select count(*)::int from public.notifications where user_id = :'can' and type = 'paused'), 1, 'the player is told');
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000006","role":"authenticated"}';
select throws_ok($$select public.reserve_seat('acacacac-acac-4cac-8cac-000000000001')$$, 'P0001', 'paused', 'paused: cannot join');
select throws_ok($$select public.create_match('22222222-2222-4222-8222-000000000004', now() + interval '4 days', '7v7', 280000)$$, 'P0001', 'paused', 'paused: cannot create');
-- Refill by a new join forgives the late leaver.
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000007","role":"authenticated"}';
select is(public.cancel_seat('adadadad-adad-4dad-8dad-000000000005'), 'late_no_refund', 'late leave');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000008","role":"authenticated"}';
select lives_ok($$select public.reserve_seat('acacacac-acac-4cac-8cac-000000000004')$$, 'someone takes a seat');
reset role;
select is((select status::text from public.participants where id = 'adadadad-adad-4dad-8dad-000000000005'), 'cancelled_refund', 'the late leaver is forgiven');
-- Refill by the bench forgives at once.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000010","role":"authenticated"}';
select is(public.cancel_seat('adadadad-adad-4dad-8dad-000000000007'), 'refund', 'bench takes the seat: no effect');
reset role;
select is((select bench from public.participants where id = 'adadadad-adad-4dad-8dad-000000000008'), false, 'the bench player moved up');
select ok(not exists (select 1 from public.events where user_id = :'ali' and type in ('late_cancel', 'very_late_cancel')), 'no late leave logged');

select * from finish();
rollback;
