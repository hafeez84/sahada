-- "Yedek oyuncu": bench seats (0046). Run with: supabase test db
begin;
select plan(12);

\set mert '11111111-1111-4111-8111-000000000002'
\set burak '11111111-1111-4111-8111-000000000003'
\set last '11111111-1111-4111-8111-000000000012'
\set kayisi '22222222-2222-4222-8222-000000000001'

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select throws_ok(format('select public.create_match(%L, %L, %L, 200000, p_bench_slots => 4)', :'kayisi', date_trunc('hour', now()) + interval '10 days', '5v5'),
  'invalid_bench', 'at most 3 bench seats');
create temp table bm on commit drop as
  select public.create_match(:'kayisi', date_trunc('hour', now()) + interval '10 days', '5v5', 200000, p_bench_slots => 1) as id;
grant select on bm to authenticated;
reset role; reset request.jwt.claims;

-- Fill the field (5v5 = 10 seats; the organizer holds one).
insert into public.participants (match_id, user_id, status)
select (select id from bm), ('11111111-1111-4111-8111-0000000000' || lpad(n::text, 2, '0'))::uuid, 'reserved'
from generate_series(3, 11) n;
select is(public.seats_taken((select id from bm)), 10, 'field is full');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000012","role":"authenticated"}';
create temp table bseat on commit drop as select public.reserve_seat((select id from bm), 1::smallint) as id;
grant select on bseat to authenticated;
select is((select (bench, team)::text from public.participants where id = (select id from bseat)), '(t,)',
  'a full field sends the next player to the bench, on no side');
select is(public.seats_confirmed((select id from bm)), 10, 'the bench does not count toward the threshold');
select is((select (j ->> 'benchSlots')::int from (select public.get_match((select id from bm), 38.3552, 38.3095) j) x), 1, 'match shows its bench seats');
select is((select count(*)::int from (select public.get_match((select id from bm), 38.3552, 38.3095) j) x,
  jsonb_array_elements(j -> 'participants') p where (p ->> 'bench')::boolean), 1, 'roster marks the bench player');
reset role; reset request.jwt.claims;

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select throws_ok(format('select public.reserve_seat(%L)', (select id from bm)), 'match_full', 'field and bench full');
reset role; reset request.jwt.claims;

select throws_ok(format('update public.participants set team = 1 where id = %L', (select id from bseat)), '23514', null,
  'a bench seat has no side');

-- A field player leaves: the bench player moves up and hears about it.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select lives_ok(format('select public.cancel_seat(%L)', (select id from public.participants where match_id = (select id from bm) and user_id = :'burak')),
  'Burak leaves');
reset role; reset request.jwt.claims;
select is((select bench from public.participants where id = (select id from bseat)), false, 'the bench player takes the seat');
select isnt((select team from public.participants where id = (select id from bseat)), null, 'and gets a side');
select is((select count(*)::int from public.notifications where user_id = :'last' and type = 'bench_promoted'), 1, 'and is notified');

select * from finish();
rollback;
