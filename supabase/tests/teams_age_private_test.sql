-- Age (18+ since 0052), two teams, private matches, duration and note (0039). Run with: supabase test db
begin;
select plan(17);

\set mert '11111111-1111-4111-8111-000000000002'
\set burak '11111111-1111-4111-8111-000000000003'
\set onur '11111111-1111-4111-8111-000000000004'
\set kayisi '22222222-2222-4222-8222-000000000001'

-- ---------------------------------------------------------------- age
select throws_ok(format('update public.profiles set birth_year = %s where id = %L', extract(year from now())::int - 17, :'onur'),
  'invalid_birth_year', 'under 18 is refused');
select lives_ok(format('update public.profiles set birth_year = %s where id = %L', extract(year from now())::int - 24, :'onur'),
  '18+ is fine');
-- A profile from before 0039 (no birth year) can still be updated otherwise.
set local session_replication_role = replica;
update public.profiles set birth_year = null where id = :'burak';
set local session_replication_role = origin;
select lives_ok(format('update public.profiles set city = %L where id = %L', 'Malatya', :'burak'), 'old profile without a birth year keeps working');
select throws_ok(format('update public.profiles set birth_year = null, first_name = %L where id = %L', 'Burak', :'onur'),
  'invalid_birth_year', 'a set birth year cannot be removed');
update public.profiles set birth_year = extract(year from now())::int - 30 where id = :'burak';

-- ---------------------------------------------------------------- create: duration, private, note
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select throws_ok(format('select public.create_match(%L, %L, %L, 200000, 45)', :'kayisi', date_trunc('hour', now()) + interval '10 days', '5v5'),
  'invalid_duration', 'only 60/90/120 minutes');
create temp table pm on commit drop as
  select public.create_match(:'kayisi', date_trunc('hour', now()) + interval '10 days', '5v5', 200000, 90,
    p_is_private => true, p_note => '  Topu getirin  ') as id;
grant select on pm to authenticated;
select is((select ends_at - starts_at from public.matches where id = (select id from pm)), interval '90 minutes', '90-minute match');
select is((select note from public.matches where id = (select id from pm)), 'Topu getirin', 'note is trimmed');
select is((select team from public.participants where match_id = (select id from pm) and is_organizer), 1::smallint, 'organizer starts on team 1');

-- ---------------------------------------------------------------- private
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.list_matches(38.3552, 38.3095) j where j ->> 'id' = (select id from pm)::text), 0,
  'private match is not listed');
select is((select public.get_match_by_code((select share_code from public.matches where id = (select id from pm)), 38.3552, 38.3095) ->> 'id'),
  (select id from pm)::text, 'but opens from its link');

-- ---------------------------------------------------------------- teams
create temp table seat1 on commit drop as select public.reserve_seat((select id from pm)) as id;
select is((select team from public.participants where id = (select id from seat1)), 2::smallint,
  'no side chosen: the emptier one');
select is((select (j -> 'participants' -> 1 -> 'person' ->> 'age')::int from (select public.get_match((select id from pm), 38.3552, 38.3095) j) x), 30,
  'age shown in the roster');
-- Fill team 2 to 5 (capacity 10 → 5 a side) as postgres, then ask for it again.
reset role;
insert into public.participants (match_id, user_id, status, team)
select (select id from pm), u, 'reserved', 2
from unnest(array['11111111-1111-4111-8111-000000000005', '11111111-1111-4111-8111-000000000006',
                  '11111111-1111-4111-8111-000000000007', '11111111-1111-4111-8111-000000000008']::uuid[]) u;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select throws_ok(format('select public.reserve_seat(%L, 2::smallint)', (select id from pm)), 'team_full', 'a full side refuses');
create temp table seat2 on commit drop as select public.reserve_seat((select id from pm), 1::smallint) as id;
select is((select team from public.participants where id = (select id from seat2)), 1::smallint, 'the other side works');

-- set_team: own seat yes, someone else's no (unless organizer).
select throws_ok(format('select public.set_team(%L, 1::smallint)',
    (select id from public.participants where match_id = (select id from pm) and user_id = :'burak')), 'not_allowed', 'cannot move another player');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select lives_ok(format('select public.set_team(%L, 1::smallint)',
    (select id from public.participants where match_id = (select id from pm) and user_id = :'burak')), 'a player switches side');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select lives_ok(format('select public.set_team(%L, 2::smallint)',
    (select id from public.participants where match_id = (select id from pm) and user_id = :'burak')), 'the organizer moves players');

select * from finish();
rollback;
