-- check_in (0001_init.sql, never tested before), submit_ratings/repeat_match/crews
-- (0009_checkin_ratings_crews.sql). Run with: supabase test db
begin;
select plan(18);

\set organizer '11111111-1111-4111-8111-000000000001'
\set u2 '11111111-1111-4111-8111-000000000002'
\set u4 '11111111-1111-4111-8111-000000000004'
\set kayisi '22222222-2222-4222-8222-000000000001'
-- pitch's own coordinates, so haversine_m() against them is 0.
\set lat 38.3552
\set lng 38.3095
-- far away (~1 degree), well past the 300m check-in radius.
\set far_lat 39.3552
\set far_lng 39.3095

-- ---------------------------------------------------------------- check_in fixtures
-- confirmed match, starting now (check-in window is starts_at +/- 30 min by default).
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status) values
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000001', :'organizer', :'kayisi',
   now(), now() + interval '1 hour', '5v5', 10, 8, 200000, 20000, 0, now() - interval '3 hours', 'confirmed');
insert into public.participants (id, match_id, user_id, status, is_organizer) values
  ('cccccccc-cccc-4ccc-8ccc-000000000001', 'bbbbbbbb-bbbb-4bbb-8bbb-000000000001', :'organizer', 'reserved', true);

-- Rejections return the reason (0030) so the checkin_reject event isn't rolled back.
select is(
  public.check_in_at('11111111-1111-4111-8111-000000000001'::uuid, 'bbbbbbbb-bbbb-4bbb-8bbb-000000000001'::uuid,
      'WRONGCODE', null, null, now()),
  'invalid_code', 'a wrong code with no GPS fallback is rejected'
);
select is(
  public.check_in_at('11111111-1111-4111-8111-000000000001'::uuid, 'bbbbbbbb-bbbb-4bbb-8bbb-000000000001'::uuid,
      public.checkin_code_for('bbbbbbbb-bbbb-4bbb-8bbb-000000000001'::uuid, floor(extract(epoch from now()) / 60)::bigint - 5), null, null, now()),
  'invalid_code', 'a code from 5 minutes ago (more than one bucket back) is rejected'
);
select is(
  public.check_in_at('11111111-1111-4111-8111-000000000001'::uuid, 'bbbbbbbb-bbbb-4bbb-8bbb-000000000001'::uuid,
      null, :far_lat, :far_lng, now()),
  'too_far', 'GPS more than 300m from the pitch is rejected'
);
select throws_ok(
  format($$select public.check_in_at('11111111-1111-4111-8111-000000000001'::uuid, 'bbbbbbbb-bbbb-4bbb-8bbb-000000000001'::uuid,
      null, %s, %s, now() - interval '2 hours')$$, :lat, :lng),
  'checkin_closed', 'outside the check-in window is rejected even with valid GPS'
);
select is(
  public.check_in_at('11111111-1111-4111-8111-000000000001'::uuid, 'bbbbbbbb-bbbb-4bbb-8bbb-000000000001'::uuid, null, :lat, :lng, now()),
  'ok', 'valid GPS within the window checks in'
);
select is(
  (select status from public.participants where id = 'cccccccc-cccc-4ccc-8ccc-000000000001'),
  'checked_in'::participant_status_t, 'the participant row flips to checked_in'
);

-- ---------------------------------------------------------------- submit_ratings fixtures
-- played match, ended 1h ago (well inside the 48h rating window).
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status) values
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000002', :'organizer', :'kayisi',
   now() - interval '3 hours', now() - interval '1 hour', '5v5', 10, 8, 200000, 20000, 0,
   now() - interval '6 hours', 'played');
insert into public.participants (id, match_id, user_id, status, is_organizer) values
  ('cccccccc-cccc-4ccc-8ccc-000000000002', 'bbbbbbbb-bbbb-4bbb-8bbb-000000000002', :'organizer', 'checked_in', true),
  ('cccccccc-cccc-4ccc-8ccc-000000000003', 'bbbbbbbb-bbbb-4bbb-8bbb-000000000002', :'u2', 'checked_in', false);

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select public.submit_ratings('bbbbbbbb-bbbb-4bbb-8bbb-000000000002'::uuid,
  jsonb_build_array(jsonb_build_object('ratee_id', :'organizer', 'fair_play', 5, 'showed_up', true)));
-- resubmit with a different score for the same (match, rater, ratee) — must update in place, not error.
select public.submit_ratings('bbbbbbbb-bbbb-4bbb-8bbb-000000000002'::uuid,
  jsonb_build_array(jsonb_build_object('ratee_id', :'organizer', 'fair_play', 3, 'showed_up', true)));
reset role;
reset request.jwt.claims;
select is(
  (select fair_play from public.ratings where match_id = 'bbbbbbbb-bbbb-4bbb-8bbb-000000000002' and rater_id = :'u2'::uuid and ratee_id = :'organizer'::uuid),
  3::smallint, 'resubmitting the same rating updates it in place (idempotent via the unique constraint)'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select throws_ok(
  format($$select public.submit_ratings('bbbbbbbb-bbbb-4bbb-8bbb-000000000002'::uuid, %L::jsonb)$$,
    jsonb_build_array(jsonb_build_object('ratee_id', :'organizer', 'fair_play', 5, 'showed_up', true))),
  'not_checked_in', 'a rater who was never checked in for the match is rejected'
);
reset role;
reset request.jwt.claims;

-- window-closed match: played, ended well over 48h ago.
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status) values
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000003', :'organizer', :'kayisi',
   now() - interval '4 days', now() - interval '3 days', '5v5', 10, 8, 200000, 20000, 0,
   now() - interval '4 days 3 hours', 'played');
insert into public.participants (match_id, user_id, status, is_organizer) values
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000003', :'organizer', 'checked_in', true);
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select throws_ok(
  format($$select public.submit_ratings('bbbbbbbb-bbbb-4bbb-8bbb-000000000003'::uuid, %L::jsonb)$$, '[]'::jsonb),
  'rating_window_closed', 'rating more than 48h after the match ended is rejected'
);
reset role;
reset request.jwt.claims;

-- ---------------------------------------------------------------- repeat_match
-- 'played' match not yet at any organizer limit (Emre is trusted_organizer, limit 10).
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select public.repeat_match('bbbbbbbb-bbbb-4bbb-8bbb-000000000002'::uuid) as new_match_id \gset
reset role;
reset request.jwt.claims;

select is(
  (select repeat_of from public.matches where id = :'new_match_id'::uuid),
  'bbbbbbbb-bbbb-4bbb-8bbb-000000000002'::uuid, 'repeat_match links back to the original via repeat_of'
);
select is(
  (select starts_at from public.matches where id = :'new_match_id'::uuid),
  (select starts_at + interval '7 days' from public.matches where id = 'bbbbbbbb-bbbb-4bbb-8bbb-000000000002'),
  'the repeated match starts exactly 7 days after the original'
);
select isnt(
  (select priority_until from public.matches where id = :'new_match_id'::uuid), null,
  'the repeated match has a priority window set'
);
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select throws_ok(
  $$select public.repeat_match('bbbbbbbb-bbbb-4bbb-8bbb-000000000002'::uuid)$$,
  'not_organizer', 'a non-organizer cannot repeat someone else''s match'
);
reset role;
reset request.jwt.claims;

-- Onur (u4) gets a played match to repeat, plus an open match exactly where the repeat would land
-- (7 days later), so the repeat collides with his own schedule.
insert into public.matches (id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
    pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline, status) values
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000004', :'u4', :'kayisi',
   now() - interval '3 hours', now() - interval '1 hour', '5v5', 10, 8, 200000, 20000, 0,
   now() - interval '6 hours', 'played'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-000000000005', :'u4', :'kayisi',
   now() - interval '3 hours' + interval '7 days', now() - interval '1 hour' + interval '7 days', '5v5', 10, 8, 200000, 20000, 0,
   now() - interval '6 hours' + interval '7 days', 'open');
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select throws_ok(
  $$select public.repeat_match('bbbbbbbb-bbbb-4bbb-8bbb-000000000004'::uuid)$$,
  'organizer_time_conflict', 'repeating is blocked when it would overlap one of the organizer''s own matches'
);
reset role;
reset request.jwt.claims;

-- ---------------------------------------------------------------- crews
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select public.create_crew_from_match('bbbbbbbb-bbbb-4bbb-8bbb-000000000002'::uuid, 'Perşembe Ekibi') as new_crew_id \gset
reset role;
reset request.jwt.claims;

select is(
  (select count(*)::int from public.crew_members where crew_id = :'new_crew_id'::uuid),
  2, 'every checked-in participant of the match is added to the crew'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select is(
  public.create_crew_from_match('bbbbbbbb-bbbb-4bbb-8bbb-000000000002'::uuid, 'Perşembe Ekibi'), :'new_crew_id'::uuid,
  'saving the same match as a crew again returns the existing crew'
);
reset role;
reset request.jwt.claims;

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select throws_ok(
  $$select public.create_crew_from_match('bbbbbbbb-bbbb-4bbb-8bbb-000000000003'::uuid, 'Nope')$$,
  'not_checked_in', 'a caller who was never checked in for the match cannot create a crew from it'
);
reset role;
reset request.jwt.claims;

-- u2 *is* an actual member of the crew (checked-in in match 0002 above) — leave_crew as them.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select public.leave_crew(:'new_crew_id'::uuid);
reset role;
reset request.jwt.claims;
select is(
  (select count(*)::int from public.crew_members where crew_id = :'new_crew_id'::uuid and user_id = :'u2'::uuid),
  0, 'leave_crew removes the caller''s own membership'
);

select * from finish();
rollback;
