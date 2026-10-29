-- Organizer "Geldi", organizer takes a player out, roster trust fields (0056). Run with: supabase test db
begin;
select plan(12);

\set emre  '11111111-1111-4111-8111-000000000001'
\set mert  '11111111-1111-4111-8111-000000000002'
\set burak '11111111-1111-4111-8111-000000000003'
\set onur  '11111111-1111-4111-8111-000000000004'
\set kayisi '22222222-2222-4222-8222-000000000001'

-- A confirmed match starting in 10 min (check-in window open), Emre organizes, Mert and Burak hold seats.
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status) values
  ('dddddddd-0056-4ddd-8ddd-000000000001', :'emre', :'kayisi', now() + interval '10 minutes', now() + interval '70 minutes',
   '5v5', 10, 8, 0, 0, 0, now() - interval '1 hour', 'confirmed');
insert into public.participants (id, match_id, user_id, status, is_organizer) values
  ('eeeeeeee-0056-4eee-8eee-000000000001', 'dddddddd-0056-4ddd-8ddd-000000000001', :'emre', 'reserved', true),
  ('eeeeeeee-0056-4eee-8eee-000000000002', 'dddddddd-0056-4ddd-8ddd-000000000001', :'mert', 'reserved', false),
  ('eeeeeeee-0056-4eee-8eee-000000000003', 'dddddddd-0056-4ddd-8ddd-000000000001', :'burak', 'reserved', false);

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select throws_ok($$select public.organizer_mark_arrival('eeeeeeee-0056-4eee-8eee-000000000003', true)$$, 'not_organizer', 'only the organizer marks arrivals');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select lives_ok($$select public.organizer_mark_arrival('eeeeeeee-0056-4eee-8eee-000000000002', true)$$, 'the organizer marks Mert "Geldi"');
reset role; reset request.jwt.claims;
select is((select status::text || '/' || checkin_method from public.participants where id = 'eeeeeeee-0056-4eee-8eee-000000000002'),
  'checked_in/organizer', 'Mert is checked in by the organizer');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select lives_ok($$select public.organizer_mark_arrival('eeeeeeee-0056-4eee-8eee-000000000002', false)$$, 'and can take their own mark back');
-- Too late to take someone out: the match starts in 10 minutes but hasn't started, so it still works...
select lives_ok($$select public.organizer_remove_participant('eeeeeeee-0056-4eee-8eee-000000000003')$$, 'the organizer takes Burak out before kick-off');
select throws_ok($$select public.organizer_remove_participant('eeeeeeee-0056-4eee-8eee-000000000001')$$, 'not_removable', 'the organizer can''t remove themselves');
reset role; reset request.jwt.claims;
select is((select status::text from public.participants where id = 'eeeeeeee-0056-4eee-8eee-000000000003'), 'removed', 'Burak''s seat is marked removed');
select is((select count(*)::int from public.notifications where user_id = :'burak' and type = 'removed_from_match'), 1, 'Burak is told');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select throws_ok($$select public.reserve_seat('dddddddd-0056-4ddd-8ddd-000000000001')$$, 'removed_by_organizer', 'Burak can''t rejoin that match');
select ok((public.get_match('dddddddd-0056-4ddd-8ddd-000000000001', 41.0, 29.0) ->> 'removedMe')::boolean, 'the match tells Burak he was removed');
reset role; reset request.jwt.claims;

-- ...and once it has started, nobody can be taken out.
update public.matches set starts_at = now() - interval '5 minutes' where id = 'dddddddd-0056-4ddd-8ddd-000000000001';
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select throws_ok($$select public.organizer_remove_participant('eeeeeeee-0056-4eee-8eee-000000000002')$$, 'not_removable', 'no removals after kick-off');
reset role; reset request.jwt.claims;

-- The roster carries each player's show-up rate and fair play (null until there is enough data).
update public.profiles set reliability = 0.85, fair_play_avg = 4.2 where id = :'mert';
select is((select p -> 'person' ->> 'reliabilityPct' || '/' || (p -> 'person' ->> 'fairPlayAvg')
  from public.matches m, jsonb_array_elements(public.match_json(m, 38.3552, 38.3095) -> 'participants') p
  where m.id = 'dddddddd-0056-4ddd-8ddd-000000000001' and p -> 'person' ->> 'id' = :'mert'), '85/4.20', 'match_json shows show-up % and fair play');

select * from finish();
rollback;
