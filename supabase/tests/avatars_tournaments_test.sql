-- Avatars and Sahada Kupası (0047). Run with: supabase test db
begin;
select plan(24);

\set emre  '11111111-1111-4111-8111-000000000001'
\set mert  '11111111-1111-4111-8111-000000000002'
\set burak '11111111-1111-4111-8111-000000000003'
\set kayisi '22222222-2222-4222-8222-000000000001'
\set ca 'cccccccc-cccc-4ccc-8ccc-000000000001'
\set cb 'cccccccc-cccc-4ccc-8ccc-000000000002'
\set cc 'cccccccc-cccc-4ccc-8ccc-000000000003'
\set cd 'cccccccc-cccc-4ccc-8ccc-000000000004'

-- ---------------------------------------------------------------- avatars
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select throws_ok($$update public.profiles set avatar = 'messi' where id = '11111111-1111-4111-8111-000000000002'$$, '23514', null, 'only the set avatars');
select lives_ok($$update public.profiles set avatar = 'scorpion' where id = '11111111-1111-4111-8111-000000000002'$$, 'the 0050 avatars are allowed');
select lives_ok($$update public.profiles set avatar = 'rabona' where id = '11111111-1111-4111-8111-000000000002'$$, 'a player picks an avatar');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select is(public.public_profile(:'mert') ->> 'avatar', 'rabona', 'others see it on the profile');
reset role; reset request.jwt.claims;

-- ---------------------------------------------------------------- setup: admin; crews A (Mert, 5), B (Burak, 4), C and D (Emre's, 5 each)
update public.profiles set is_admin = (id = :'emre') where id in (:'emre', :'mert', :'burak');
insert into public.crews (id, name, owner_id) values (:'ca', 'Perşembe Ekibi', :'mert'), (:'cb', 'Vadi Gençleri', :'burak'),
  (:'cc', 'C Takımı', :'emre'), (:'cd', 'D Takımı', :'emre');
insert into public.crew_members (crew_id, user_id)
select c, ('11111111-1111-4111-8111-0000000000' || lpad(n::text, 2, '0'))::uuid
from (values (:'ca'::uuid, 2, 6), (:'cb'::uuid, 3, 7), (:'cc'::uuid, 1, 5), (:'cd'::uuid, 7, 11)) v(c, a, b), generate_series(a, b) n;
delete from public.crew_members where crew_id = :'cb' and user_id = '11111111-1111-4111-8111-000000000006';

-- ---------------------------------------------------------------- create
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select throws_ok(format($q$select public.admin_create_tournament(%L, 'Sahada Kupası', now() + interval '7 days', '5v5', 4, now() + interval '5 days', 'Forma seti')$q$, :'kayisi'),
  'not_admin', 'only admins create cups');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select throws_ok($q$select public.admin_create_tournament('22222222-2222-4222-8222-000000000003', 'Sahada Kupası', now() + interval '7 days', '5v5', 4, now() + interval '5 days', 'Forma seti')$q$,
  'pitch_not_partner', 'only at partner pitches');
select throws_ok(format($q$select public.admin_create_tournament(%L, 'Sahada Kupası', now() + interval '7 days', '5v5', 4, now() + interval '8 days', 'Forma seti')$q$, :'kayisi'),
  'invalid_deadline', 'registration closes before kick-off');
create temp table cup on commit drop as
  select public.admin_create_tournament(:'kayisi', '  Sahada Kupası  ', now() + interval '7 days', '5v5', 4, now() + interval '5 days',
    'Şampiyona forma seti + 1 saat ücretsiz saha') as id;
grant select on cup to authenticated;
reset role; reset request.jwt.claims;
select is((select title || '/' || city || '/' || status from public.tournaments where id = (select id from cup)), 'Sahada Kupası/Malatya/open',
  'cup takes the pitch city, title trimmed');

-- ---------------------------------------------------------------- register
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select throws_ok(format('select public.register_crew(%L, %L)', (select id from cup), :'ca'), 'not_crew_owner', 'only the crew owner registers it');
select throws_ok(format('select public.register_crew(%L, %L)', (select id from cup), :'cb'), 'crew_too_small', 'a 5v5 cup needs 5 members');
select is((public.get_tournament((select id from cup)) -> 'myCrews' -> 0 ->> 'bigEnough')::boolean, false, 'the app is told the crew is too small');
select throws_ok(format('insert into public.tournament_teams values (%L, %L, %L)', (select id from cup), :'cb', :'burak'), '42501', null, 'no direct writes');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select lives_ok(format('select public.register_crew(%L, %L)', (select id from cup), :'ca'), 'Mert registers his crew');
select throws_ok(format('select public.register_crew(%L, %L)', (select id from cup), :'ca'), 'already_registered', 'once per cup');
select is(jsonb_array_length(public.get_tournament((select id from cup)) -> 'teams'), 1, 'the cup lists the team');
select is((select count(*)::int from public.list_tournaments() j where j ->> 'id' = (select id from cup)::text), 1, 'listed in my city');
reset role; reset request.jwt.claims;
select is((select count(*)::int from public.notifications where type = 'tournament_registered'), 5, 'every crew member hears about it');

-- ---------------------------------------------------------------- full cup closes, withdraw reopens
insert into public.crew_members (crew_id, user_id) values (:'cb', '11111111-1111-4111-8111-000000000012');
insert into public.tournament_teams (tournament_id, crew_id, registered_by) values ((select id from cup), :'cc', :'emre'), ((select id from cup), :'cd', :'emre');
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select lives_ok(format('select public.register_crew(%L, %L)', (select id from cup), :'cb'), 'a fifth member makes crew B eligible; it takes the last spot');
reset role; reset request.jwt.claims;
select is((select status from public.tournaments where id = (select id from cup)), 'closed', 'a full cup closes');
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select lives_ok(format('select public.withdraw_crew(%L, %L)', (select id from cup), :'cb'), 'Burak withdraws');
reset role; reset request.jwt.claims;
select is((select status from public.tournaments where id = (select id from cup)), 'open', 'and the spot opens again');

-- ---------------------------------------------------------------- result
update public.tournaments set starts_at = now() - interval '2 hours', registration_deadline = now() - interval '1 day' where id = (select id from cup);
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select throws_ok(format('select public.admin_finish_tournament(%L, %L, %L)', (select id from cup), :'ca', :'cb'), 'invalid_result',
  'champion and runner-up must be in the cup');
select lives_ok(format('select public.admin_finish_tournament(%L, %L, %L)', (select id from cup), :'ca', :'cc'), 'admin enters the result');
reset role; reset request.jwt.claims;
select is((select count(*)::int from public.notifications where type = 'tournament_finished' and body = 'Şampiyon: Perşembe Ekibi'), 11,
  'everyone in the three crews hears the champion (11 players, once each)');

select * from finish();
rollback;
