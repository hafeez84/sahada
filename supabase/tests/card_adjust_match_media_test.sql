-- Card adjustments and match photos/videos (0043). Run with: supabase test db
begin;
select plan(16);

\set mert '11111111-1111-4111-8111-000000000002'
\set burak '11111111-1111-4111-8111-000000000003'
\set kayisi '22222222-2222-4222-8222-000000000001'

-- ---------------------------------------------------------------- card adjustments
select ok(public.card_adjust_ok('{}'), 'no adjustment is valid');
select ok(public.card_adjust_ok('{"pace": 6, "shooting": -4, "defending": -2}'), 'points moved, summing to 0');
select ok(not public.card_adjust_ok('{"pace": 5}'), 'adding points without taking any is refused');
select ok(not public.card_adjust_ok('{"pace": 11, "shooting": -11}'), 'more than 10 on one attribute is refused');
select ok(not public.card_adjust_ok('{"speed": 2, "pace": -2}'), 'unknown attribute is refused');
select ok(not public.card_adjust_ok('{"pace": "2", "shooting": -2}'), 'a string value is refused');
select ok(not public.card_adjust_ok('{"pace": 2.5, "shooting": -2.5}'), 'fractions are refused');

select throws_ok($$update public.profiles set card_adjust = '{"pace": 10}' where id = '11111111-1111-4111-8111-000000000002'$$,
  '23514', null, 'the column check guards direct writes');

create temp table before on commit drop as select public.player_card(:'mert') as c;
update public.profiles set card_adjust = '{"pace": 8, "shooting": -8}' where id = :'mert';
select ok(((public.player_card(:'mert') -> 'attrs' ->> 'pace')::int > ((select c from before) -> 'attrs' ->> 'pace')::int)
      and ((public.player_card(:'mert') -> 'attrs' ->> 'shooting')::int < ((select c from before) -> 'attrs' ->> 'shooting')::int),
  'the card moves pace up and shooting down');

-- ---------------------------------------------------------------- match photos and videos
create temp table mm on commit drop as
with x as (
  insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline)
  values (:'mert', :'kayisi', now() + interval '3 days', now() + interval '3 days 1 hour', '5v5', 10, 8, 200000, 20000, 0, now() + interval '2 days')
  returning id)
select id from x;
grant select on mm to authenticated;

-- What the app's upload writes: bucket match-media, <match>/<file>, as the signed-in user.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select throws_ok(format($$insert into storage.objects (bucket_id, name, owner_id) values ('match-media', %L, %L)$$,
  (select id from mm)::text || '/b.webp', :'burak'), '42501', null, 'a player cannot add media to someone else''s match');

set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select lives_ok(format($$insert into storage.objects (bucket_id, name, owner_id) select 'match-media', %L || '/' || n || '.webp', %L from generate_series(1, 6) n$$,
  (select id from mm)::text, :'mert'), 'the organizer adds six');
select throws_ok(format($$insert into storage.objects (bucket_id, name, owner_id) values ('match-media', %L, %L)$$,
  (select id from mm)::text || '/7.mp4', :'mert'), '42501', null, 'not a seventh');
select throws_ok(format($$insert into storage.objects (bucket_id, name, owner_id) values ('match-media', 'not-a-match/x.webp', %L)$$, :'mert'),
  '42501', null, 'only under a match folder');
select is((select count(*)::int from storage.objects where bucket_id = 'match-media'), 6, 'the organizer sees their own files');

set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select is((select count(*)::int from storage.objects where bucket_id = 'match-media'), 0, 'others cannot list the bucket');
select is(cardinality(public.match_media((select id from mm))), 6, 'but anyone can get one match''s files by its id');
reset role;
reset request.jwt.claims;

select * from finish();
rollback;
