-- Pitch catalogue (0016_pitch_catalog.sql). Run with: supabase test db
begin;
select plan(9);

\set burak '11111111-1111-4111-8111-000000000003'
\set onur '11111111-1111-4111-8111-000000000004'
\set emre '11111111-1111-4111-8111-000000000001'

insert into public.pitches (id, name, city, lat, lng, status, source, source_ref) values
  ('cccccccc-cccc-4ccc-8ccc-000000000001', 'İçe Aktarılmış Halı Saha', 'Malatya', 38.36, 38.31, 'unverified', 'overture', 'ov-1'),
  ('cccccccc-cccc-4ccc-8ccc-000000000002', 'Bekleyen Saha', 'Malatya', 38.37, 38.32, 'pending', 'user', null);
update public.pitches set created_by = :'emre' where id = 'cccccccc-cccc-4ccc-8ccc-000000000002';

-- A played match at the imported pitch: Burak checked in, Onur did not.
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status) values
  ('cccccccc-cccc-4ccc-8ccc-000000000010', :'emre', 'cccccccc-cccc-4ccc-8ccc-000000000001',
   now() - interval '3 hours', now() - interval '2 hours', '5v5', 10, 8, 200000, 20000, 0, now() - interval '5 hours', 'played');
insert into public.participants (match_id, user_id, status) values
  ('cccccccc-cccc-4ccc-8ccc-000000000010', :'burak', 'checked_in'),
  ('cccccccc-cccc-4ccc-8ccc-000000000010', :'onur', 'no_show');

select throws_ok(
  $$insert into public.pitches (name, lat, lng, source, source_ref) values ('Kopya', 38, 38, 'overture', 'ov-1')$$,
  '23505', null, 'the same source id cannot be imported twice'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select ok(exists (select 1 from public.pitches where id = 'cccccccc-cccc-4ccc-8ccc-000000000001'), 'unverified pitches are visible');
select ok(not exists (select 1 from public.pitches where id = 'cccccccc-cccc-4ccc-8ccc-000000000002'), 'someone else''s pending pitch is not');
select lives_ok(
  $$select public.create_match('cccccccc-cccc-4ccc-8ccc-000000000001'::uuid, now() + interval '4 days', '5v5', 200000)$$,
  'a match can be created at an unverified pitch'
);
select lives_ok($$select public.rate_pitch('cccccccc-cccc-4ccc-8ccc-000000000010'::uuid, 4, 3, 5, true)$$, 'a checked-in player rates the pitch');
select lives_ok($$select public.rate_pitch('cccccccc-cccc-4ccc-8ccc-000000000010'::uuid, 2)$$, 'rating again overwrites');
reset role;
reset request.jwt.claims;

select is(
  (select (rating_avg, rating_count)::text from public.pitches where id = 'cccccccc-cccc-4ccc-8ccc-000000000001'),
  '(2.0,1)', 'the pitch keeps one rating per player per match, average updated'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select throws_ok(
  $$select public.rate_pitch('cccccccc-cccc-4ccc-8ccc-000000000010'::uuid, 5)$$,
  'not_checked_in', 'a player who did not come cannot rate the pitch'
);
reset role;
reset request.jwt.claims;

select ok(
  not has_function_privilege('anon', 'public.rate_pitch(uuid, int, int, int, boolean)', 'execute'),
  'signed-out users cannot rate pitches'
);

select * from finish();
rollback;
