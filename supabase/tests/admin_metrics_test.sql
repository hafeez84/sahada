-- Pilot metrics for Yönetim (0038), sign-up sources (0073). Run with: supabase test db
begin;
select plan(10);

\set emre '11111111-1111-4111-8111-000000000001'
\set mert '11111111-1111-4111-8111-000000000002'
\set burak '11111111-1111-4111-8111-000000000003'
\set onur '11111111-1111-4111-8111-000000000004'
\set kayisi '22222222-2222-4222-8222-000000000001'

-- Only our fixtures count (rolled back at the end).
truncate public.matches cascade;
delete from public.events where type = 'booking_timeout';
update public.profiles set is_admin = true where id = :'emre';

-- 20 days ago: played; Mert + Burak came, Onur didn't. 10 days ago: played, Mert came again.
-- 5 days ago: cancelled.
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status)
values ('99999999-9999-4999-8999-000000000001', :'emre', :'kayisi', now() - interval '20 days', now() - interval '20 days' + interval '1 hour', '5v5', 10, 8, 200000, 20000, 0, now() - interval '21 days', 'played'),
       ('99999999-9999-4999-8999-000000000002', :'emre', :'kayisi', now() - interval '10 days', now() - interval '10 days' + interval '1 hour', '5v5', 10, 8, 200000, 20000, 0, now() - interval '11 days', 'played'),
       ('99999999-9999-4999-8999-000000000003', :'emre', :'kayisi', now() - interval '5 days', now() - interval '5 days' + interval '1 hour', '5v5', 10, 8, 200000, 20000, 0, now() - interval '6 days', 'cancelled');
insert into public.participants (match_id, user_id, status) values
  ('99999999-9999-4999-8999-000000000001', :'mert', 'checked_in'),
  ('99999999-9999-4999-8999-000000000001', :'burak', 'checked_in'),
  ('99999999-9999-4999-8999-000000000001', :'onur', 'no_show'),
  ('99999999-9999-4999-8999-000000000002', :'mert', 'checked_in');
insert into public.events (user_id, type, match_id) values (:'emre', 'booking_timeout', '99999999-9999-4999-8999-000000000003');

set local role authenticated;
-- "Bizi nereden duydun?": a player answers for themselves only, from the fixed list.
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
update public.profiles set heard_from = 'friend' where id in (:'mert', :'burak');
select throws_ok($$update public.profiles set heard_from = 'billboard' where id = '11111111-1111-4111-8111-000000000002'$$,
  '23514', null, 'only the listed answers');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
create temp table mx on commit drop as select public.admin_metrics(42) as j;
select is((select (j ->> 'matchesEnded')::int from mx), 3, 'three matches started in the window');
select is((select (j ->> 'confirmation')::int from mx), 67, 'two of three were played: 67 %');
select is((select (j ->> 'repeat14')::int from mx), 50, 'Mert came back within 14 days, Burak did not: 50 %');
select is((select (j ->> 'noShow')::int from mx), 25, 'one no-show out of four seats in played matches');
select is((select (j ->> 'bookingTimeouts')::int from mx), 1, 'booking timeouts counted');
select is((select jsonb_array_length(j -> 'weeks') from mx), 6, 'six weekly rows');
select is((select (s ->> 'signups')::int from mx, jsonb_array_elements(j -> 'sources') s where s ->> 'source' = 'friend'), 1,
  'Mert''s answer counts, Burak''s row was not his to change');
select ok((select bool_or(s ->> 'source' = 'none') from mx, jsonb_array_elements(j -> 'sources') s), 'skipped answers show as none');

set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select throws_ok('select public.admin_metrics()', 'not_admin', 'admins only');

select * from finish();
rollback;
