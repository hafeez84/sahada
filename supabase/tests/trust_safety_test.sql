-- Phase 7: risk score, hold/ban, trust levels, rating rings, limits, devices (0030). Run with: supabase test db
begin;
select plan(27);

\set admin '11111111-1111-4111-8111-000000000001'
\set onur '11111111-1111-4111-8111-000000000004'
\set selim '11111111-1111-4111-8111-000000000005'
\set can '11111111-1111-4111-8111-000000000006'
\set kaan '11111111-1111-4111-8111-000000000007'
\set tolga '11111111-1111-4111-8111-000000000008'
\set ali '11111111-1111-4111-8111-000000000010'
\set umut '11111111-1111-4111-8111-000000000011'
\set eren '11111111-1111-4111-8111-000000000012'
\set kayisi '22222222-2222-4222-8222-000000000001'

update public.profiles set is_admin = true where id = :'admin';
-- The e2e suite leaves events, ratings and reports in the same local DB; start clean (rolled back).
delete from public.events; delete from public.ratings; delete from public.reports;
delete from public.devices; delete from public.risk_scores;
update public.profiles set is_on_hold = false, is_banned = false;

-- ---------------------------------------------------------------- grants
select ok(not has_function_privilege('authenticated', 'public.compute_risk(uuid)', 'execute'), 'risk scoring is internal');
select ok(not has_function_privilege('authenticated', 'public.ban_user(uuid)', 'execute'), 'banning is internal');
select ok(not has_function_privilege('authenticated', 'public.recompute_trust(uuid)', 'execute'), 'trust recompute is internal');
select ok(has_function_privilege('authenticated', 'public.register_device(text, text)', 'execute')
          and not has_function_privilege('anon', 'public.register_device(text, text)', 'execute'), 'devices: signed-in only');

-- ---------------------------------------------------------------- hold at 60, admin clear
select public.log_event(:'kaan', 'booking_timeout');
select public.log_event(:'kaan', 'booking_timeout');
select is((select score from public.risk_scores where user_id = :'kaan'), 60, 'two booking timeouts score 60');
select ok((select is_on_hold and not is_banned from public.profiles where id = :'kaan'), '60 puts the account on hold');
select ok(exists (select 1 from public.notifications where user_id = :'kaan' and type = 'account_hold'), 'the user is told');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000005","role":"authenticated"}';
select throws_ok($$select public.admin_review_account('11111111-1111-4111-8111-000000000007', 'clear')$$, 'not_admin', 'only admins review accounts');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select lives_ok($$select public.admin_review_account('11111111-1111-4111-8111-000000000007', 'clear')$$, 'admin clears the hold');
reset role;
select is(public.compute_risk(:'kaan'), 0, 'events before the review no longer count');
select ok((select not is_on_hold from public.profiles where id = :'kaan'), 'and the hold stays lifted');

-- ---------------------------------------------------------------- reports → +40, confirmed fraud → +60 → ban at 100
with x as (
  insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline)
  values (:'tolga', :'kayisi', now() + interval '3 days', now() + interval '3 days 1 hour', '5v5', 10, 8, 200000, 20000, 0, now() + interval '2 days')
  returning id)
insert into public.participants (match_id, user_id, status) select id, :'eren', 'reserved' from x;
insert into public.reports (reporter_id, reported_id, reason) values
  (:'onur', :'tolga', 'abusive'), (:'selim', :'tolga', 'abusive'), (:'can', :'tolga', 'fake_match_fraud');
select is((select score from public.risk_scores where user_id = :'tolga'), 40, 'three people reporting: +40');
update public.reports set status = 'actioned' where reported_id = :'tolga' and reason = 'fake_match_fraud';
select is((select score from public.risk_scores where user_id = :'tolga'), 100, 'confirmed fraud report: +60');
select ok((select is_banned from public.profiles where id = :'tolga'), '100 bans the account');
select is((select status::text from public.matches where organizer_id = :'tolga' order by created_at desc limit 1), 'cancelled', 'their upcoming match is cancelled');
select is((select p.status::text from public.participants p join public.matches mm on mm.id = p.match_id
           where mm.organizer_id = :'tolga' and p.user_id = :'eren'), 'cancelled_refund', 'players in it get their seat refunded');

-- ---------------------------------------------------------------- device shared with a banned account
insert into public.devices (user_id, device_hash) values (:'tolga', 'hash-shared'), (:'onur', 'hash-shared');
select is(public.compute_risk(:'onur'), 100, 'sharing a device with a banned account: +100');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000005","role":"authenticated"}';
select public.register_device('install-id-0123456789abcdef', 'ios');
reset role;
select ok(exists (select 1 from public.devices where user_id = :'selim' and device_hash = encode(extensions.digest('install-id-0123456789abcdef', 'sha256'), 'hex')),
  'register_device stores only the hash');

-- ---------------------------------------------------------------- new-account match, no-show rate, GPS rejects
select public.log_event(:'selim', 'create_match_new_account');
with x as (
  insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status)
  select :'admin', :'kayisi', now() - make_interval(days => g), now() - make_interval(days => g) + interval '1 hour', '5v5', 10, 8, 200000, 20000, 0,
         now() - make_interval(days => g + 1), 'played'
  from generate_series(10, 14) g returning id)
insert into public.participants (match_id, user_id, status)
select id, :'selim', case when row_number() over () <= 2 then 'no_show' else 'checked_in' end::participant_status_t from x;
select public.log_event(:'selim', 'checkin_reject', null, '{"distance_m": 900}');
select public.log_event(:'selim', 'checkin_reject', null, '{"distance_m": 900}');
select public.log_event(:'selim', 'checkin_reject', null, '{"distance_m": 900}');
select is((select array_agg(r ->> 'rule' order by r ->> 'rule') from public.risk_scores, jsonb_array_elements(reasons) r where user_id = :'selim'),
  array['checkin_gps_rejects', 'new_account_match', 'no_show_rate'], 'new-account match +10, no-show rate +20, 3 GPS rejects +20');
select is((select score from public.risk_scores where user_id = :'selim'), 50, 'scored 50 (not on hold)');

-- ---------------------------------------------------------------- trust levels
update public.profiles set photo_path = 'x.jpg' where id in (:'ali', :'umut');
with x as (
  insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status)
  select :'admin', :'kayisi', now() - make_interval(days => g), now() - make_interval(days => g) + interval '1 hour', '5v5', 10, 8, 200000, 20000, 0,
         now() - make_interval(days => g + 1), 'played'
  from generate_series(20, 21) g returning id)
insert into public.participants (match_id, user_id, status) select id, u, 'checked_in' from x, unnest(array[:'ali'::uuid, :'umut'::uuid]) u;
insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status)
select :'umut', :'kayisi', now() - make_interval(days => g), now() - make_interval(days => g) + interval '1 hour', '5v5', 10, 8, 200000, 20000, 0,
       now() - make_interval(days => g + 1), 'played'
from generate_series(30, 34) g;
select is(public.recompute_trust(:'ali')::text, 'verified', 'photo + 2 checked-in matches: verified');
select is(public.recompute_trust(:'umut')::text, 'trusted_organizer', '+ 5 hosted played matches, no cancels: trusted organizer');
insert into public.reports (reporter_id, reported_id, reason) values (:'can', :'ali', 'abusive');
select is((select trust::text from public.profiles where id = :'ali'), 'new', 'an open report downgrades');

-- ---------------------------------------------------------------- rating ring
-- Ali and Umut rate each other 5★ on three matches; Can rates Ali 2★ three times.
with x as (
  insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status)
  select :'admin', :'kayisi', now() - make_interval(days => g), now() - make_interval(days => g) + interval '1 hour', '5v5', 10, 8, 200000, 20000, 0,
         now() - make_interval(days => g + 1), 'played'
  from generate_series(40, 42) g returning id)
insert into public.ratings (match_id, rater_id, ratee_id, fair_play)
select id, a, b, s from x, (values (:'ali'::uuid, :'umut'::uuid, 5), (:'umut'::uuid, :'ali'::uuid, 5), (:'can'::uuid, :'ali'::uuid, 2)) v(a, b, s);
select public.recompute_fair_play(:'ali');
select is((select fair_play_avg from public.profiles where id = :'ali'), 2.00::numeric, 'mutual 5★ ring ratings are left out of the average');

-- ---------------------------------------------------------------- limits, chat
insert into public.reports (reporter_id, reported_id, reason) select :'eren', :'admin', 'other' from generate_series(1, 10);
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000012","role":"authenticated"}';
select throws_ok($$select public.report_user('11111111-1111-4111-8111-000000000004', 'abusive')$$, 'report_limit', '10 reports a day at most');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000008","role":"authenticated"}';
select throws_ok($$select public.send_match_message('66666666-6666-4666-8666-000000000001', 'selam')$$, 'account_on_hold', 'banned accounts cannot chat');
reset role;
reset request.jwt.claims;

set local role service_role;
select public.otp_record_failure('905320000044');
reset role;
select ok(exists (select 1 from public.events where type = 'otp_fail' and payload ->> 'phone' = '905320000044'), 'wrong sign-in codes are logged');

select * from finish();
rollback;
