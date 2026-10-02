-- Organizer sees players' phones; photos in the match chat (0037). Run with: supabase test db
begin;
select plan(9);

\set mert '11111111-1111-4111-8111-000000000002'
\set burak '11111111-1111-4111-8111-000000000003'
\set onur '11111111-1111-4111-8111-000000000004'
\set kayisi '22222222-2222-4222-8222-000000000001'

with x as (
  insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline)
  values (:'mert', :'kayisi', now() + interval '3 days', now() + interval '3 days 1 hour', '5v5', 10, 8, 200000, 20000, 0, now() + interval '2 days')
  returning id)
insert into public.participants (match_id, user_id, status, is_organizer)
select id, u, 'reserved', u = :'mert' from x, unnest(array[:'mert'::uuid, :'burak'::uuid]) u;
create temp table pm on commit drop as select id from public.matches where organizer_id = :'mert' and pitch_price_kurus = 200000 and capacity = 10 order by created_at desc limit 1;
grant select on pm to authenticated;

-- ---------------------------------------------------------------- phones
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select is((select jsonb_object_keys(public.match_phones((select id from pm)))), :'burak', 'the organizer gets the players'' numbers, not their own');
select ok((public.match_phones((select id from pm)) ->> :'burak') ~ '^\+[0-9]+$', 'as +<digits>');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select throws_ok(format('select public.match_phones(%L)', (select id from pm)), 'not_organizer', 'players cannot read each other''s numbers');
reset role;
reset request.jwt.claims;

-- ---------------------------------------------------------------- photos
-- What the app's upload writes (bucket chat, <match>/<me>/<file>).
insert into storage.objects (bucket_id, name, owner_id)
values ('chat', (select id from pm)::text || '/' || :'burak' || '/p1.webp', :'burak');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select lives_ok(format('select public.send_match_message(%L, %L, %L)', (select id from pm), '', (select id from pm)::text || '/' || '11111111-1111-4111-8111-000000000003' || '/p1.webp'),
  'a photo without text');
select throws_ok(format('select public.send_match_message(%L, %L, %L)', (select id from pm), '', (select id from pm)::text || '/' || '11111111-1111-4111-8111-000000000003' || '/nope.webp'),
  'invalid_image', 'only a photo that was uploaded');
select throws_ok(format('select public.send_match_message(%L, %L, %L)', (select id from pm), 'x', (select id from pm)::text || '/' || '11111111-1111-4111-8111-000000000002' || '/p1.webp'),
  'invalid_image', 'only from my own folder');
select throws_ok(format('select public.send_match_message(%L, %L)', (select id from pm), '  '), 'invalid_message', 'no empty messages');
select is((select count(*)::int from storage.objects where bucket_id = 'chat'), 1, 'chat members see the photo');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select is((select count(*)::int from storage.objects where bucket_id = 'chat'), 0, 'others do not');
reset role;
reset request.jwt.claims;

select * from finish();
rollback;
