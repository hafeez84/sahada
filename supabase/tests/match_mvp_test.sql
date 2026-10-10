-- MVP reveal (0042). Run with: supabase test db
begin;
select plan(5);

\set mert '11111111-1111-4111-8111-000000000002'
\set burak '11111111-1111-4111-8111-000000000003'
\set onur '11111111-1111-4111-8111-000000000004'
\set kaan '11111111-1111-4111-8111-000000000005'
\set kayisi '22222222-2222-4222-8222-000000000001'

-- Played three days ago (48 h window closed) and one hour ago (window open).
create temp table mm on commit drop as
with x as (
  insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status)
  values (:'mert', :'kayisi', now() - interval '73 hours', now() - interval '72 hours', '5v5', 10, 8, 200000, 20000, 0, now() - interval '74 hours', 'played'),
         (:'mert', :'kayisi', now() - interval '2 hours', now() - interval '1 hour', '5v5', 10, 8, 200000, 20000, 0, now() - interval '3 hours', 'played')
  returning id, ends_at)
select id, ends_at < now() - interval '60 hours' as closed from x;
grant select on mm to authenticated;
insert into public.participants (match_id, user_id, status, is_organizer)
select m.id, u, 'checked_in', u = :'mert' from mm m, unnest(array[:'mert'::uuid, :'burak'::uuid, :'onur'::uuid]) u;
insert into public.match_mvp_votes (match_id, voter_id, player_id)
select m.id, v, :'mert' from mm m, unnest(array[:'burak'::uuid, :'onur'::uuid]) v;
insert into public.match_mvp_votes (match_id, voter_id, player_id)
select m.id, :'mert', :'burak' from mm m;

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select is((public.match_mvp((select id from mm where closed)) -> 'winners' -> 0 ->> 'id'), :'mert', 'closed window: Mert is MVP');
select is((public.match_mvp((select id from mm where closed)) ->> 'votes')::int, 2, 'with two votes');
select is((public.match_mvp((select id from mm where closed)) ->> 'voters')::int, 3, 'out of three voters');
select is(public.match_mvp((select id from mm where not closed)), null, 'open window: nothing yet');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000005","role":"authenticated"}';
select is(public.match_mvp((select id from mm where closed)), null, 'not in the match: nothing');

select * from finish();
rollback;
