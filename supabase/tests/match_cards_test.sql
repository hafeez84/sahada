-- Lobby card overalls (0041). Run with: supabase test db
begin;
select plan(3);

\set mert '11111111-1111-4111-8111-000000000002'
\set burak '11111111-1111-4111-8111-000000000003'
\set kayisi '22222222-2222-4222-8222-000000000001'

create temp table cm on commit drop as
with x as (
  insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status)
  values (:'mert', :'kayisi', now() + interval '1 day', now() + interval '1 day 1 hour', '5v5', 10, 8, 200000, 20000, 0, now() + interval '20 hours', 'open')
  returning id)
select id from x;
grant select on cm to authenticated;
insert into public.participants (match_id, user_id, status, is_organizer)
select (select id from cm), u, 'reserved', u = :'mert' from unnest(array[:'mert'::uuid, :'burak'::uuid]) u;

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select is((select jsonb_typeof(public.match_cards((select id from cm)))), 'object', 'returns an object');
select is((select (public.match_cards((select id from cm)) ->> :'mert')::int),
  (select (public.player_card(:'mert') ->> 'overall')::int), 'overall matches the player card');
select is((select public.match_cards(gen_random_uuid())), '{}'::jsonb, 'unknown match is empty');

select * from finish();
rollback;
