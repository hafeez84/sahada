-- reschedule_match + free leave after a time change (0023_reschedule_match.sql). Run with: supabase test db
begin;
select plan(13);

\set organizer '11111111-1111-4111-8111-000000000001'
\set u2 '11111111-1111-4111-8111-000000000002'
\set u3 '11111111-1111-4111-8111-000000000003'
\set kayisi '22222222-2222-4222-8222-000000000001'

-- A: open, in 2 days, 3 h join lead. B: the organizer's other match, in 3 days. C: confirmed.
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status) values
  ('cccccccc-cccc-4ccc-8ccc-000000000001', :'organizer', :'kayisi', now() + interval '2 days', now() + interval '2 days 1 hour',
   '5v5', 10, 8, 200000, 20000, 0, now() + interval '2 days' - interval '3 hours', 'open'),
  ('cccccccc-cccc-4ccc-8ccc-000000000002', :'organizer', :'kayisi', now() + interval '3 days', now() + interval '3 days 1 hour',
   '5v5', 10, 8, 200000, 20000, 0, now() + interval '3 days' - interval '3 hours', 'open'),
  ('cccccccc-cccc-4ccc-8ccc-000000000003', :'organizer', :'kayisi', now() + interval '4 days', now() + interval '4 days 1 hour',
   '5v5', 10, 8, 200000, 20000, 0, now() + interval '4 days' - interval '3 hours', 'confirmed');
insert into public.participants (id, match_id, user_id, status, is_organizer, created_at) values
  ('eeeeeeee-eeee-4eee-8eee-000000000001', 'cccccccc-cccc-4ccc-8ccc-000000000001', :'organizer', 'reserved', true, now() - interval '2 hours'),
  ('eeeeeeee-eeee-4eee-8eee-000000000002', 'cccccccc-cccc-4ccc-8ccc-000000000001', :'u2', 'reserved', false, now() - interval '1 hour');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select throws_ok($$select public.reschedule_match('cccccccc-cccc-4ccc-8ccc-000000000001', now() + interval '10 hours')$$,
  'not_organizer', 'only the organizer can change the time');

set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select throws_ok($$select public.reschedule_match('cccccccc-cccc-4ccc-8ccc-000000000001', now() + interval '3 days 30 minutes')$$,
  'organizer_time_conflict', 'cannot move onto another of my matches');
select throws_ok($$select public.reschedule_match('cccccccc-cccc-4ccc-8ccc-000000000001', now() + interval '2 hours')$$,
  'starts_too_soon', 'new time must leave the join lead time');
select throws_ok($$select public.reschedule_match('cccccccc-cccc-4ccc-8ccc-000000000003', now() + interval '5 days')$$,
  'not_reschedulable', 'a confirmed match cannot be moved');
select lives_ok($$select public.reschedule_match('cccccccc-cccc-4ccc-8ccc-000000000001', now() + interval '10 hours')$$,
  'organizer moves the match');
reset role;

select is((select ends_at - starts_at from public.matches where id = 'cccccccc-cccc-4ccc-8ccc-000000000001'), interval '1 hour', 'duration kept');
select is((select starts_at - join_deadline from public.matches where id = 'cccccccc-cccc-4ccc-8ccc-000000000001'), interval '3 hours', 'join lead kept');
select is((select previous_starts_at from public.matches where id = 'cccccccc-cccc-4ccc-8ccc-000000000001'), now() + interval '2 days', 'old time remembered');
select is((select array_agg(user_id) from public.notifications where type = 'match_rescheduled' and data ->> 'match_id' = 'cccccccc-cccc-4ccc-8ccc-000000000001'), array[:'u2'::uuid], 'players are notified, the organizer is not');

-- u3 joins after the change: they agreed to the new time. Joined an hour ago, past the 30-min grace
-- (10l), so the change is moved 2 h back to keep "after the change" true.
update public.matches set rescheduled_at = rescheduled_at - interval '2 hours' where id = 'cccccccc-cccc-4ccc-8ccc-000000000001';
update public.participants set created_at = now() - interval '3 hours' where id = 'eeeeeeee-eeee-4eee-8eee-000000000002';
insert into public.participants (id, match_id, user_id, status, created_at) values
  ('eeeeeeee-eeee-4eee-8eee-000000000003', 'cccccccc-cccc-4ccc-8ccc-000000000001', :'u3', 'reserved', now() - interval '1 hour');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select is((select refundable from public.preview_cancel('eeeeeeee-eeee-4eee-8eee-000000000003')), false, 'joined after the change: usual 24 h rule');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select is((public.get_match('cccccccc-cccc-4ccc-8ccc-000000000001', 38.3552, 38.3095) ->> 'canLeaveFree')::boolean, true, 'match shows the free-leave option');
select is(public.cancel_seat('eeeeeeee-eeee-4eee-8eee-000000000002'), 'refund', 'joined before the change: leaves with a refund under 24 h');
reset role;
reset request.jwt.claims;

select ok(not has_function_privilege('anon', 'public.reschedule_match(uuid, timestamptz)', 'execute'), 'signed-out users cannot reschedule');

select * from finish();
rollback;
