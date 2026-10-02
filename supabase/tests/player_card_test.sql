-- Positions, skill ratings, player card, account deletion guard (0033). Run with: supabase test db
begin;
select plan(12);

\set mert '11111111-1111-4111-8111-000000000002'
\set burak '11111111-1111-4111-8111-000000000003'
\set onur '11111111-1111-4111-8111-000000000004'
\set kayisi '22222222-2222-4222-8222-000000000001'

-- ---------------------------------------------------------------- positions
update public.profiles set positions = '{forward,midfielder,forward}', level = 'intermediate' where id = :'mert';
select is((select positions::text || '/' || position from public.profiles where id = :'mert'), '{forward,midfielder}/forward',
  'duplicates dropped, order kept, first one is the primary');
update public.profiles set position = 'midfielder' where id = :'mert';
select is((select positions::text from public.profiles where id = :'mert'), '{midfielder,forward}',
  'an older build changing only position makes it the primary');
select throws_ok($$update public.profiles set positions = '{}', position = null where id = '11111111-1111-4111-8111-000000000003'$$,
  '23514', null, 'at least one position');

-- ---------------------------------------------------------------- card from the signup level
update public.profiles set positions = '{midfielder}', level = 'intermediate' where id = :'mert';
update public.profiles set positions = '{forward}', level = 'advanced' where id = :'burak';
select is((public.player_card(:'mert') -> 'attrs' ->> 'passing')::int, 76, 'intermediate midfielder: PAS 70 + 6');
select is((public.player_card(:'mert') -> 'attrs' ->> 'pace')::int, 70, 'intermediate: the rest start at 70');
select is((public.player_card(:'burak') -> 'attrs' ->> 'shooting')::int, 88, 'advanced forward: ŞUT 82 + 6');
select is((public.player_card(:'mert') ->> 'overall')::int, 72, 'overall is the average of the six');

-- ---------------------------------------------------------------- teammates' skill ratings move it
with x as (
  insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status)
  values (:'onur', :'kayisi', now() - interval '3 hours', now() - interval '2 hours', '5v5', 10, 8, 200000, 20000, 0, now() - interval '5 hours', 'played')
  returning id)
insert into public.participants (match_id, user_id, status) select id, u, 'checked_in' from x, unnest(array[:'mert'::uuid, :'burak'::uuid, :'onur'::uuid]) u;

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select lives_ok(format($$select public.submit_ratings(%L, '[{"ratee_id": "11111111-1111-4111-8111-000000000002", "fair_play": 4, "showed_up": true, "skills": {"passing": 5, "pace": 1}}]')$$,
  (select id from public.matches where organizer_id = '11111111-1111-4111-8111-000000000004' and status = 'played' order by created_at desc limit 1)),
  'a teammate rates skills along with fair play');
reset role;
reset request.jwt.claims;
-- (76*5 + 94) / 6 = 79; (70*5 + 40) / 6 = 65
select is((public.player_card(:'mert') -> 'attrs' ->> 'passing')::int, 79, 'a 5 for PAS pulls it up, weighted against the start');
select is((public.player_card(:'mert') -> 'attrs' ->> 'pace')::int, 65, 'a 1 for HIZ pulls it down');

-- ---------------------------------------------------------------- account deletion
insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline)
values (:'onur', :'kayisi', now() + interval '2 days', now() + interval '2 days 1 hour', '5v5', 10, 8, 200000, 20000, 0, now() + interval '1 day');
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select throws_ok($$select public.delete_account()$$, 'has_upcoming_matches', 'organizers cancel their upcoming matches first');
reset role;
reset request.jwt.claims;

select ok(not has_function_privilege('anon', 'public.player_card(uuid)', 'execute'), 'signed-out users cannot read cards');

select * from finish();
rollback;
