-- Oyunda (0049): games + account names on the profile. Run with: supabase test db
begin;
select plan(10);

\set u01 '11111111-1111-4111-8111-000000000001'
\set u02 '11111111-1111-4111-8111-000000000002'
\set u03 '11111111-1111-4111-8111-000000000003'

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';

select lives_ok($$ update public.profiles set games = '{eafc,valorant}', gamer_tags = '{"psn":"emre44","riot":"Emre#TR1"}'
  where id = '11111111-1111-4111-8111-000000000001' $$, 'a player saves their own games and names');
select throws_ok($$ update public.profiles set games = '{tetris}' where id = '11111111-1111-4111-8111-000000000001' $$,
  '23514', null, 'an unknown game is refused');
select throws_ok($$ update public.profiles set gamer_tags = '{"discord":"emre"}' where id = '11111111-1111-4111-8111-000000000001' $$,
  '23514', null, 'an unknown account is refused');
select throws_ok(format($$ update public.profiles set gamer_tags = '{"psn":"%s"}' where id = '11111111-1111-4111-8111-000000000001' $$, repeat('a', 41)),
  '23514', null, 'a name over 40 characters is refused');
select throws_ok($$ update public.profiles set gamer_tags = jsonb_build_object('psn', E'emre\n44') where id = '11111111-1111-4111-8111-000000000001' $$,
  '23514', null, 'a line break is refused');
select throws_ok($$ update public.profiles set gamer_tags = '["emre"]' where id = '11111111-1111-4111-8111-000000000001' $$,
  '23514', null, 'only an object is accepted');

-- Someone else's row: RLS hides it, so the update touches nothing.
update public.profiles set games = '{cs2}' where id = :'u02';
reset role;
select is((select games from public.profiles where id = :'u02'), '{}'::text[], 'nobody writes another player''s games');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select is(public.public_profile(:'u01') -> 'games', '["eafc", "valorant"]'::jsonb, 'other players see the games');
select is(public.public_profile(:'u01') -> 'gamerTags' ->> 'riot', 'Emre#TR1', 'and the account names, #tag kept');

reset role;
insert into public.blocks (blocker_id, blocked_id) values (:'u01', :'u03');
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select throws_ok($$ select public.public_profile('11111111-1111-4111-8111-000000000001') $$, 'P0001', 'blocked', 'a blocked player sees nothing');
reset role;

select * from finish();
rollback;
