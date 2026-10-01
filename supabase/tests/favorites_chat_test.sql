-- Favorites + one-per-hour notification, match chat (0026_favorites_chat.sql). Run with: supabase test db
begin;
select plan(13);

\set organizer '11111111-1111-4111-8111-000000000001'
\set u2 '11111111-1111-4111-8111-000000000002'
\set u3 '11111111-1111-4111-8111-000000000003'
\set u5 '11111111-1111-4111-8111-000000000005'
\set u6 '11111111-1111-4111-8111-000000000006'
\set kayisi '22222222-2222-4222-8222-000000000001'
\set other '22222222-2222-4222-8222-000000000003'

-- u2 and u5 favorite Kayısı; u5 has blocked the organizer. u3 favorites the organizer's crew.
insert into public.favorite_pitches (user_id, pitch_id) values (:'u2', :'kayisi'), (:'u5', :'kayisi'), (:'organizer', :'kayisi');
insert into public.blocks (blocker_id, blocked_id) values (:'u5', :'organizer');
insert into public.crews (id, name, owner_id) values ('dddddddd-0000-4000-8000-000000000001', 'Salı ekibi', :'organizer');
insert into public.crew_members (crew_id, user_id, added_by) values
  ('dddddddd-0000-4000-8000-000000000001', :'organizer', :'organizer'),
  ('dddddddd-0000-4000-8000-000000000001', :'u3', :'organizer');
insert into public.favorite_crews (user_id, crew_id) values (:'u3', 'dddddddd-0000-4000-8000-000000000001');

delete from public.notifications;
-- Two matches open at Kayısı within the hour, one elsewhere.
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline) values
  ('ffffffff-0000-4000-8000-000000000001', :'organizer', :'kayisi', now() + interval '2 days', now() + interval '2 days 1 hour', '5v5', 10, 8, 200000, 20000, 0, now() + interval '1 day'),
  ('ffffffff-0000-4000-8000-000000000002', :'organizer', :'kayisi', now() + interval '3 days', now() + interval '3 days 1 hour', '5v5', 10, 8, 200000, 20000, 0, now() + interval '2 days'),
  ('ffffffff-0000-4000-8000-000000000003', :'organizer', :'other', now() + interval '4 days', now() + interval '4 days 1 hour', '5v5', 10, 8, 200000, 20000, 0, now() + interval '3 days');

select is((select count(*)::int from public.notifications where user_id = :'u2' and type = 'fav_match'), 1, 'favorite pitch: one notification for two matches in the hour');
select is((select count(*)::int from public.notifications where user_id = :'u5'), 0, 'no notification across a block');
select is((select count(*)::int from public.notifications where user_id = :'organizer'), 0, 'the organizer is not notified about their own match');
select is((select count(*)::int from public.notifications where user_id = :'u3' and type = 'fav_match'), 1, 'favorite crew: its owner opening a match notifies (once an hour)');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000006","role":"authenticated"}';
select throws_ok($$insert into public.favorite_crews (user_id, crew_id) values ('11111111-1111-4111-8111-000000000006', 'dddddddd-0000-4000-8000-000000000001')$$,
  '42501', null, 'cannot favorite a crew I am not in');
reset role;

-- Chat on match 1: organizer (seatless here) and u2 with a seat; u6 has none; u2 blocks u3, who also has a seat.
insert into public.participants (match_id, user_id, status) values
  ('ffffffff-0000-4000-8000-000000000001', :'u2', 'reserved'),
  ('ffffffff-0000-4000-8000-000000000001', :'u3', 'reserved');
insert into public.blocks (blocker_id, blocked_id) values (:'u2', :'u3');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select lives_ok($$select public.send_match_message('ffffffff-0000-4000-8000-000000000001', '  Kim forma getiriyor?  ')$$, 'a player with a seat can write');
select throws_ok($$select public.send_match_message('ffffffff-0000-4000-8000-000000000001', '   ')$$, 'invalid_message', 'empty messages are refused');
select throws_ok($$insert into public.match_messages (match_id, user_id, body) values ('ffffffff-0000-4000-8000-000000000001', '11111111-1111-4111-8111-000000000002', 'x')$$,
  '42501', null, 'no direct inserts');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select lives_ok($$select public.send_match_message('ffffffff-0000-4000-8000-000000000001', 'Ben getiririm')$$, 'another player writes');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000006","role":"authenticated"}';
select throws_ok($$select public.send_match_message('ffffffff-0000-4000-8000-000000000001', 'Merhaba')$$, 'not_in_match', 'no seat, no chat');
select is((select count(*)::int from public.match_messages where match_id = 'ffffffff-0000-4000-8000-000000000001'), 0, 'outsiders read nothing');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select is((select body from public.match_messages where match_id = 'ffffffff-0000-4000-8000-000000000001' order by created_at, body limit 1), 'Ben getiririm', 'the organizer reads the chat (body trimmed on send)');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select is((select array_agg(body) from public.match_messages where match_id = 'ffffffff-0000-4000-8000-000000000001'), array['Kim forma getiriyor?'], 'messages from people I blocked are hidden');
reset role;
reset request.jwt.claims;

select * from finish();
rollback;
