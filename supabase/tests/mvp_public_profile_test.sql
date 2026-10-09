-- MVP votes and the public player profile (0040). Run with: supabase test db
begin;
select plan(9);

\set mert '11111111-1111-4111-8111-000000000002'
\set burak '11111111-1111-4111-8111-000000000003'
\set onur '11111111-1111-4111-8111-000000000004'
\set kaan '11111111-1111-4111-8111-000000000005'
\set kayisi '22222222-2222-4222-8222-000000000001'

-- A match that ended an hour ago; Mert, Burak and Onur checked in.
create temp table pm on commit drop as
with x as (
  insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status)
  values (:'mert', :'kayisi', now() - interval '2 hours', now() - interval '1 hour', '5v5', 10, 8, 200000, 20000, 0, now() - interval '3 hours', 'played')
  returning id)
select id from x;
grant select on pm to authenticated;
insert into public.participants (match_id, user_id, status, is_organizer)
select (select id from pm), u, 'checked_in', u = :'mert' from unnest(array[:'mert'::uuid, :'burak'::uuid, :'onur'::uuid]) u;

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select throws_ok(format('select public.submit_ratings(%L, %L, %L)', (select id from pm), '[]', :'burak'), 'invalid_mvp', 'no voting for yourself');
select throws_ok(format('select public.submit_ratings(%L, %L, %L)', (select id from pm), '[]', :'kaan'), 'invalid_mvp', 'only players who came');
select lives_ok(format('select public.submit_ratings(%L, %L, %L)', (select id from pm), '[]', :'mert'), 'Burak votes Mert');
select lives_ok(format('select public.submit_ratings(%L, %L, %L)', (select id from pm), '[]', :'onur'), 'and can change the vote');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select lives_ok(format('select public.submit_ratings(%L, %L, %L)', (select id from pm), '[]', :'mert'), 'Onur votes Mert');

-- 1 vote each for Mert and Onur: a tie, both count as MVP.
select is((public.public_profile(:'mert') ->> 'mvpCount')::int, 1, 'MVP counted');
select is((public.public_profile(:'onur') ->> 'mvpCount')::int, 1, 'ties count for everyone tied');
select ok(not (public.public_profile(:'mert') ? 'birthYear') and length(public.public_profile(:'mert') ->> 'lastName') = 1,
  'profile shows the surname initial and no birth year');

reset role;
insert into public.blocks (blocker_id, blocked_id) values (:'mert', :'onur');
set local role authenticated;
select throws_ok(format('select public.public_profile(%L)', :'mert'), 'blocked', 'blocked users cannot open each other');

select * from finish();
rollback;
