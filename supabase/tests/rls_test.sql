-- RLS guarantees the app depends on (BUILD_PLAN Phase 2, SPEC §3 and §6).
-- Run with: supabase test db
begin;
select plan(11);

-- Emre and Mert come from supabase/seed.sql.
\set emre '11111111-1111-4111-8111-000000000001'
\set mert '11111111-1111-4111-8111-000000000002'
\set kayisi '22222222-2222-4222-8222-000000000001'

-- Fixtures are created as the owner, before dropping into the authenticated role.
insert into public.matches (
  id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
  pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline
) values (
  '33333333-3333-4333-8333-000000000001', :'emre', :'kayisi',
  now() + interval '2 days', now() + interval '2 days 1 hour',
  '7v7', 14, 12, 280000, 20000, 1500, now() + interval '1 day'
);

insert into public.participants (id, match_id, user_id, status, is_organizer) values
  ('44444444-4444-4444-8444-000000000001', '33333333-3333-4333-8333-000000000001', :'emre', 'reserved', true),
  ('44444444-4444-4444-8444-000000000002', '33333333-3333-4333-8333-000000000001', :'mert', 'reserved', false);

-- One payment each, so "can I see someone else's?" is a real question.
insert into public.payments (id, user_id, match_id, participant_id, amount_kurus, status) values
  ('55555555-5555-4555-8555-000000000001', :'emre', '33333333-3333-4333-8333-000000000001', '44444444-4444-4444-8444-000000000001', 1500, 'succeeded'),
  ('55555555-5555-4555-8555-000000000002', :'mert', '33333333-3333-4333-8333-000000000001', '44444444-4444-4444-8444-000000000002', 1500, 'succeeded');

-- ---------------------------------------------------------------- as Mert
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';

select is(
  (select count(*)::int from public.payments),
  1,
  'a user sees only their own payments'
);
select is(
  (select user_id from public.payments),
  :'mert'::uuid,
  'and the one they see is theirs'
);
select is(
  (select count(*)::int from public.payments where id = '55555555-5555-4555-8555-000000000001'),
  0,
  'another user''s payment row is invisible even when asked for by id'
);

-- The app must go through RPCs; direct writes to the money/state tables are denied.
select throws_ok(
  $$insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity,
      min_players, pitch_price_kurus, seat_price_kurus, service_fee_kurus, join_deadline)
    values ('11111111-1111-4111-8111-000000000002', '22222222-2222-4222-8222-000000000001',
      now() + interval '3 days', now() + interval '3 days 1 hour', '7v7', 14, 12, 280000, 20000, 1500,
      now() + interval '2 days')$$,
  '42501',
  'new row violates row-level security policy for table "matches"',
  'a user cannot insert a match directly'
);

select throws_ok(
  $$insert into public.participants (match_id, user_id, status)
    values ('33333333-3333-4333-8333-000000000001', '11111111-1111-4111-8111-000000000002', 'reserved')$$,
  '42501',
  'new row violates row-level security policy for table "participants"',
  'a user cannot insert a participant directly (no free seats)'
);

select throws_ok(
  $$insert into public.payments (user_id, match_id, participant_id, amount_kurus, status)
    values ('11111111-1111-4111-8111-000000000002', '33333333-3333-4333-8333-000000000001',
            '44444444-4444-4444-8444-000000000002', 1500, 'succeeded')$$,
  '42501',
  'new row violates row-level security policy for table "payments"',
  'a user cannot insert a payment directly (no self-granted seats)'
);

-- A user must not be able to promote themselves out of the trust system.
select throws_ok(
  $$update public.profiles set trust = 'trusted_organizer'
     where id = '11111111-1111-4111-8111-000000000002'$$,
  'not allowed',
  'a user cannot raise their own trust level'
);

-- ---------------------------------------------------------------- public projection
select is(
  (select count(*)::int from public.public_profiles where id = :'emre'::uuid),
  1,
  'public_profiles exposes other players'
);
select has_column('public', 'public_profiles', 'last_initial', 'public_profiles offers only an initial');
select hasnt_column('public', 'public_profiles', 'last_name', 'public_profiles does not expose last names');
select is(
  (select last_initial from public.public_profiles where id = :'emre'::uuid),
  'A.',
  'the initial is just the first letter of the surname'
);

select * from finish();
rollback;
