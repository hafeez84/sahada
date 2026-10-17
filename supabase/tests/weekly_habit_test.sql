-- Weekly habit (0048): Monday digest, card-moved push, city leaderboard. Run with: supabase test db
begin;
select plan(20);

\set u01 '11111111-1111-4111-8111-000000000001'
\set u02 '11111111-1111-4111-8111-000000000002'
\set u03 '11111111-1111-4111-8111-000000000003'
\set u04 '11111111-1111-4111-8111-000000000004'
\set u05 '11111111-1111-4111-8111-000000000005'
\set u06 '11111111-1111-4111-8111-000000000006'
\set u07 '11111111-1111-4111-8111-000000000007'
\set u08 '11111111-1111-4111-8111-000000000008'
\set u09 '11111111-1111-4111-8111-000000000009'
\set u12 '11111111-1111-4111-8111-000000000012'
\set kayisi '22222222-2222-4222-8222-000000000001'
\set vadi '22222222-2222-4222-8222-000000000003'

create function pg_temp.mk(p_id uuid, p_pitch uuid, p_at timestamptz, p_status match_status_t default 'open', p_private boolean default false)
returns void language sql as $$
  insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, women_only, join_deadline, status, is_private)
  values (p_id, '11111111-1111-4111-8111-000000000001', p_pitch, p_at, p_at + interval '1 hour', '5v5', 10, 8,
    100000, 10000, 1500, false, p_at - interval '1 hour', p_status, p_private)
$$;

-- ---------------------------------------------------------------- Monday digest
-- A Monday 19:00 Istanbul nine weeks out, clear of the seed's matches.
create temp table t as select date_trunc('week', now()) + interval '9 weeks 16 hours' as mon;
select pg_temp.mk('aaaaaaaa-0000-4000-8000-000000000001', :'kayisi', (select mon from t) + interval '1 day 2 hours');
select pg_temp.mk('aaaaaaaa-0000-4000-8000-000000000002', :'kayisi', (select mon from t) + interval '2 days 2 hours');
select pg_temp.mk('aaaaaaaa-0000-4000-8000-000000000003', :'kayisi', (select mon from t) + interval '2 hours', 'open', true);  -- private: never listed
select pg_temp.mk('aaaaaaaa-0000-4000-8000-000000000004', :'kayisi', (select mon from t) + interval '8 days');                   -- next week
insert into public.participants (match_id, user_id, status, is_organizer) values
  ('aaaaaaaa-0000-4000-8000-000000000001', :'u01', 'reserved', true),
  ('aaaaaaaa-0000-4000-8000-000000000002', :'u03', 'reserved', false);
update public.profiles set push_nearby = false where id = :'u04';
update public.profiles set city = 'Samsun' where id = :'u12';

select public.run_weekly_digest((select mon from t));
select is((select data ->> 'match_id' from public.notifications where user_id = :'u02' and type = 'weekly_digest'),
  'aaaaaaaa-0000-4000-8000-000000000001', 'the digest names the soonest joinable match');
select is((select title from public.notifications where user_id = :'u02' and type = 'weekly_digest'),
  'Bu hafta şehrinde 2 maç var', 'it counts this week''s public matches only');
select ok((select body like '% · Kayısı Arena Halı Saha · 9 yer boş' from public.notifications where user_id = :'u02' and type = 'weekly_digest'),
  'the body gives day, time, pitch and free seats');
select is((select count(*)::int from public.notifications where type = 'weekly_digest' and user_id in (:'u01', :'u03')), 0,
  'players with a seat this week are skipped');
select is((select count(*)::int from public.notifications where type = 'weekly_digest' and user_id = :'u04'), 0, 'the nearby switch turns it off');
select is((select count(*)::int from public.notifications where type = 'weekly_digest' and user_id = :'u12'), 0, 'other cities are skipped');
select public.run_weekly_digest((select mon from t) + interval '1 hour');
select is((select count(*)::int from public.notifications where type = 'weekly_digest' and user_id = :'u02'), 1, 'once a week');

-- ---------------------------------------------------------------- card moved
update public.profiles set card_seen_overall = case id
  when :'u05' then 50 when :'u06' then (public.player_card(:'u06') ->> 'overall')::int when :'u07' then 99 when :'u09' then 50 end
where id in (:'u05', :'u06', :'u07', :'u09');
update public.profiles set card_seen_overall = null where id = :'u08';
insert into public.ratings (match_id, rater_id, ratee_id, fair_play)
select '66666666-6666-4666-8666-000000000001', :'u02', r, 5 from unnest(array[:'u05', :'u06', :'u07', :'u08']::uuid[]) r;
select public.run_card_moves();
select is((select title from public.notifications where user_id = :'u05' and type = 'card_moved'),
  format('Kartın yükseldi: 50 → %s', public.player_card(:'u05') ->> 'overall'), 'a rise is announced');
select is((select title from public.notifications where user_id = :'u07' and type = 'card_moved'),
  format('Kartın güncellendi: 99 → %s', public.player_card(:'u07') ->> 'overall'), 'a drop is worded softly');
select is((select count(*)::int from public.notifications where type = 'card_moved' and user_id in (:'u06', :'u08', :'u09')), 0,
  'no push when unchanged, on the first save, or without new ratings');
select is((select card_seen_overall::int from public.profiles where id = :'u08'), (public.player_card(:'u08') ->> 'overall')::int,
  'the first value is stored silently');
select public.run_card_moves();
select is((select count(*)::int from public.notifications where type = 'card_moved' and user_id = :'u05'), 1, 'the same move is told once');

-- ---------------------------------------------------------------- city leaderboard (its own city: Elazığ)
update public.pitches set city = 'Elazığ' where id = :'vadi';
update public.profiles set city = 'Elazığ' where id in (:'u05', :'u06', :'u07', :'u08', :'u09');
create temp table mo as select (date_trunc('month', now() at time zone 'Europe/Istanbul') + interval '2 days') at time zone 'Europe/Istanbul' as d;
select pg_temp.mk('bbbbbbbb-0000-4000-8000-000000000001', :'vadi', (select d from mo), 'played');
select pg_temp.mk('bbbbbbbb-0000-4000-8000-000000000002', :'vadi', (select d from mo) + interval '3 hours', 'played');
select pg_temp.mk('bbbbbbbb-0000-4000-8000-000000000000', :'vadi', (select d from mo) - interval '1 month', 'played');
insert into public.participants (match_id, user_id, status) values
  ('bbbbbbbb-0000-4000-8000-000000000001', :'u05', 'checked_in'), ('bbbbbbbb-0000-4000-8000-000000000001', :'u06', 'checked_in'),
  ('bbbbbbbb-0000-4000-8000-000000000001', :'u07', 'no_show'), ('bbbbbbbb-0000-4000-8000-000000000002', :'u05', 'checked_in'),
  ('bbbbbbbb-0000-4000-8000-000000000000', :'u05', 'checked_in');
insert into public.match_mvp_votes (match_id, voter_id, player_id) values
  ('bbbbbbbb-0000-4000-8000-000000000001', :'u06', :'u05'), ('bbbbbbbb-0000-4000-8000-000000000001', :'u07', :'u05'),
  ('bbbbbbbb-0000-4000-8000-000000000001', :'u05', :'u06'),
  ('bbbbbbbb-0000-4000-8000-000000000002', :'u06', :'u05'), ('bbbbbbbb-0000-4000-8000-000000000002', :'u05', :'u06');
insert into public.ratings (match_id, rater_id, ratee_id, fair_play) values
  ('bbbbbbbb-0000-4000-8000-000000000001', :'u06', :'u05', 5), ('bbbbbbbb-0000-4000-8000-000000000001', :'u07', :'u05', 4),
  ('bbbbbbbb-0000-4000-8000-000000000001', :'u08', :'u05', 3), ('bbbbbbbb-0000-4000-8000-000000000001', :'u05', :'u06', 5);
insert into public.blocks (blocker_id, blocked_id) values (:'u09', :'u06');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000007","role":"authenticated"}';
create temp table lb on commit drop as select public.city_leaderboard(0) as j, public.city_leaderboard(-1) as prev;
select is((select j -> 'matches' -> 0 ->> 'id' || '/' || (j -> 'matches' -> 0 ->> 'value') from lb), :'u05' || '/2', 'most check-ins this month first');
select is((select jsonb_array_length(j -> 'matches') from lb), 2, 'no-shows do not count');
select is((select j -> 'mvp' -> 0 ->> 'value' || '/' || (j -> 'mvp' -> 1 ->> 'value') from lb), '2/1', 'a shared top vote counts for both');
select is((select (j -> 'fairPlay' -> 0 ->> 'value') || '/' || jsonb_array_length(j -> 'fairPlay') from lb), '4.0/1', 'fair play needs 3 ratings');
select is((select j -> 'mine' -> 'matches' from lb), 'null'::jsonb, 'my place is empty when I did not play');
select is((select prev -> 'matches' -> 0 ->> 'value' || '/' || jsonb_array_length(prev -> 'matches') from lb), '1/1', 'last month is its own board');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000009","role":"authenticated"}';
select is(jsonb_array_length(public.city_leaderboard(0) -> 'matches'), 1, 'blocked players are left out');
select throws_ok('select public.run_weekly_digest()', '42501', null, 'the jobs are not callable from the app');
reset role; reset request.jwt.claims;

select * from finish();
rollback;
