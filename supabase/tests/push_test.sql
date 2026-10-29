-- Push notifications, reminders, 1 seat left (0036). Run with: supabase test db
begin;
select plan(17);

\set mert '11111111-1111-4111-8111-000000000002'
\set burak '11111111-1111-4111-8111-000000000003'
\set onur '11111111-1111-4111-8111-000000000004'
\set kayisi '22222222-2222-4222-8222-000000000001'

-- Leftovers from e2e runs on this database.
delete from public.devices where user_id in (:'mert', :'burak');

-- ---------------------------------------------------------------- tokens
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select public.register_device('mert-install-0000000000000001', 'ios');
select lives_ok($$select public.set_push_token('mert-install-0000000000000001', 'ExponentPushToken[shared-phone]')$$, 'my install gets my token');
select throws_ok($$select public.set_push_token('mert-install-0000000000000001', 'not a token')$$, 'invalid_token', 'only Expo push tokens');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select public.register_device('burak-install-000000000000001', 'ios');
select public.set_push_token('burak-install-000000000000001', 'ExponentPushToken[shared-phone]');
reset role;
reset request.jwt.claims;
select is((select string_agg(user_id::text || '=' || coalesce(push_token, '-'), ',' order by user_id) from public.devices where user_id in (:'mert', :'burak')),
  :'mert' || '=-,' || :'burak' || '=ExponentPushToken[shared-phone]', 'signing in on the same phone moves the token');

-- ---------------------------------------------------------------- sending
update public.devices set push_token = 'ExponentPushToken[mert]' where user_id = :'mert';
create temp table q0 on commit drop as select coalesce(max(id), 0) as id from net.http_request_queue;
select public.notify(:'mert', 'match_confirmed', 'Maç onaylandı', 'Kayısı Arena · 20:00');
select is((select count(*)::int from net.http_request_queue where id > (select id from q0)), 1, 'a notification queues one push request');
select ok((select convert_from(body, 'utf8') from net.http_request_queue where id > (select id from q0)) like '%ExponentPushToken[mert]%Maç onaylandı%',
  'to my token, with the title');
select isnt((select sent_at from public.notifications where user_id = :'mert' and type = 'match_confirmed' order by created_at desc limit 1), null, 'marked as sent');

update public.profiles set push_reminders = false where id = :'mert';
select public.notify(:'mert', 'match_soon', 'Maçına 1 saat kaldı', '-');
select is((select count(*)::int from net.http_request_queue where id > (select id from q0)), 1, 'reminders off: no push for a reminder…');
select is((select count(*)::int from public.notifications where user_id = :'mert' and type = 'match_soon' and created_at = now()), 1, '…but it is in the in-app list');
update public.profiles set push_reminders = true where id = :'mert';
select public.notify(:'mert', 'owner_published', 'Hazırladıkların yayında', '-', jsonb_build_object('pitch_id', :'kayisi'));
select ok((select convert_from(body, 'utf8') from net.http_request_queue where id > (select id from q0) order by id desc limit 1)
  like '%"pitchId": "' || :'kayisi' || '"%', 'an owner push carries the pitch (0071)');

-- ---------------------------------------------------------------- reminders
with x as (
  insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status)
  values (:'onur', :'kayisi', now() + interval '50 minutes', now() + interval '110 minutes', '5v5', 10, 8, 200000, 20000, 0, now() - interval '1 hour', 'confirmed')
  returning id)
insert into public.participants (match_id, user_id, status) select id, u, 'reserved' from x, unnest(array[:'mert'::uuid, :'burak'::uuid]) u;
create temp table rm on commit drop as select id from public.matches where organizer_id = :'onur' and starts_at > now() + interval '40 minutes' and status = 'confirmed' order by created_at desc limit 1;

select public.run_reminders(now());
select is((select count(*)::int from public.notifications where type = 'match_soon' and data ->> 'match_id' = (select id::text from rm)), 2, '1 h before: every seat holder');
select is((select body from public.notifications where type = 'match_soon' and user_id = :'burak' and data ->> 'match_id' = (select id::text from rm)),
  '200 ₺ nakit getirmeyi unutma.', 'with their cash share');
select is((select count(*)::int from public.notifications where type = 'checkin_open' and data ->> 'match_id' = (select id::text from rm)), 0, 'no 10-minute push 50 min before');
select public.run_reminders(now() + interval '41 minutes');
select is((select count(*)::int from public.notifications where type in ('match_soon', 'checkin_open') and data ->> 'match_id' = (select id::text from rm)), 4,
  '10 min before: open the app at the pitch (0056); the 1 h reminder is not sent again');

-- ---------------------------------------------------------------- 1 seat left
insert into public.favorite_pitches (user_id, pitch_id) values (:'mert', :'kayisi'), (:'burak', :'kayisi');
with x as (
  insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline)
  values (:'onur', :'kayisi', now() + interval '3 days', now() + interval '3 days 1 hour', '5v5', 8, 6, 160000, 20000, 0, now() + interval '2 days')
  returning id)
insert into public.participants (match_id, user_id, status)
select id, ('11111111-1111-4111-8111-0000000000' || lpad(n::text, 2, '0'))::uuid, 'reserved' from x, generate_series(5, 10) n;
create temp table sm on commit drop as select id from public.matches where organizer_id = :'onur' and pitch_price_kurus = 160000 order by created_at desc limit 1;
select is((select count(*)::int from public.notifications where type = 'seat_left' and data ->> 'match_id' = (select id::text from sm)), 0, '2 free seats: nothing yet');
insert into public.participants (match_id, user_id, status) values ((select id from sm), :'burak', 'reserved');
select is((select string_agg(user_id::text, ',') from public.notifications where type = 'seat_left' and data ->> 'match_id' = (select id::text from sm)),
  :'mert', '1 free seat: followers of the pitch, not the one who just joined');
update public.participants set status = 'cancelled_refund' where match_id = (select id from sm) and user_id = :'burak';
insert into public.participants (match_id, user_id, status) values ((select id from sm), '11111111-1111-4111-8111-000000000011', 'reserved');
select is((select count(*)::int from public.notifications where type = 'seat_left' and data ->> 'match_id' = (select id::text from sm)), 1, 'once per match');

select ok(not has_function_privilege('authenticated', 'public.run_reminders(timestamptz)', 'execute')
  and not has_function_privilege('anon', 'public.set_push_token(text, text)', 'execute'), 'internals and signed-out callers are refused');

select * from finish();
rollback;
