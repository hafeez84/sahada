-- Sahada local seed: 4 Malatya pitches (2 partner) and 12 test users.
-- Names, districts and coordinates mirror apps/mobile/src/lib/mock.ts so the seeded data
-- matches what the screens in design/screens/*.png were drawn against.
--
-- Phones are +90 532 000 00 01..12 and line up with [auth.sms.test_otp] in config.toml,
-- so any of them signs in locally with the code 123456. Local only — never run against prod.

-- ---------------------------------------------------------------- users
-- Phone-only auth: no password, phone already confirmed so sign-in goes straight to OTP.
with seed(id, phone, first_name, last_name, position, level, gender, trust, matches_played, reliability, fair_play_avg) as (values
  ('11111111-1111-4111-8111-000000000001'::uuid, '905320000001', 'Emre',  'Aydın',  'midfielder'::position_t, 'advanced'::level_t,     'male'::gender_t,   'trusted_organizer'::trust_t, 24, 0.970, 4.60),
  ('11111111-1111-4111-8111-000000000002'::uuid, '905320000002', 'Mert',  'Kaya',   'midfielder'::position_t, 'intermediate'::level_t, 'male'::gender_t,   'verified'::trust_t,           9, 0.960, 4.50),
  ('11111111-1111-4111-8111-000000000003'::uuid, '905320000003', 'Burak', 'Yıldız', 'defender'::position_t,   'intermediate'::level_t, 'male'::gender_t,   'verified'::trust_t,           6, 0.900, 4.30),
  ('11111111-1111-4111-8111-000000000004'::uuid, '905320000004', 'Onur',  'Tan',    'forward'::position_t,    'intermediate'::level_t, 'male'::gender_t,   'new'::trust_t,                4, 0.920, 4.10),
  ('11111111-1111-4111-8111-000000000005'::uuid, '905320000005', 'Selim', 'Çelik',  'goalkeeper'::position_t, 'advanced'::level_t,     'male'::gender_t,   'verified'::trust_t,          11, 0.950, 4.70),
  ('11111111-1111-4111-8111-000000000006'::uuid, '905320000006', 'Can',   'Demir',  'defender'::position_t,   'beginner'::level_t,     'male'::gender_t,   'new'::trust_t,                2, null,  null),
  ('11111111-1111-4111-8111-000000000007'::uuid, '905320000007', 'Kaan',  'Arslan', 'forward'::position_t,    'intermediate'::level_t, 'male'::gender_t,   'new'::trust_t,                3, 0.800, 3.90),
  ('11111111-1111-4111-8111-000000000008'::uuid, '905320000008', 'Tolga', 'Aksoy',  'midfielder'::position_t, 'beginner'::level_t,     'male'::gender_t,   'new'::trust_t,                1, null,  null),
  ('11111111-1111-4111-8111-000000000009'::uuid, '905320000009', 'Deniz', 'Kurt',   'midfielder'::position_t, 'intermediate'::level_t, 'female'::gender_t, 'verified'::trust_t,           7, 0.940, 4.40),
  ('11111111-1111-4111-8111-000000000010'::uuid, '905320000010', 'Ali',   'Er',     'defender'::position_t,   'beginner'::level_t,     'male'::gender_t,   'new'::trust_t,                0, null,  null),
  ('11111111-1111-4111-8111-000000000011'::uuid, '905320000011', 'Umut',  'Sarı',   'forward'::position_t,    'advanced'::level_t,     'male'::gender_t,   'verified'::trust_t,          14, 0.930, 4.20),
  ('11111111-1111-4111-8111-000000000012'::uuid, '905320000012', 'Eren',  'Koç',    'goalkeeper'::position_t, 'intermediate'::level_t, 'male'::gender_t,   'new'::trust_t,                2, 0.750, 3.80)
)
, ins_auth as (
  insert into auth.users (
    instance_id, id, aud, role, phone, phone_confirmed_at,
    encrypted_password, raw_app_meta_data, raw_user_meta_data,
    created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change
  )
  select '00000000-0000-0000-0000-000000000000', s.id, 'authenticated', 'authenticated', s.phone, now(),
         '', '{"provider":"phone","providers":["phone"]}'::jsonb, '{}'::jsonb,
         now(), now(), '', '', '', ''
  from seed s
  returning id, phone
)
-- Phone identities, so Supabase treats these as real phone sign-ins rather than orphaned users.
, ins_identity as (
  insert into auth.identities (provider_id, user_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
  select a.phone, a.id, jsonb_build_object('sub', a.id::text, 'phone', a.phone), 'phone', now(), now(), now()
  from ins_auth a
  returning 1
)
insert into public.profiles (
  id, first_name, last_name, city, position, level, gender, trust,
  reliability, matches_played, fair_play_avg, kvkk_accepted_at, marketing_consent, birth_year
)
select s.id, s.first_name, s.last_name, 'Malatya', s.position, s.level, s.gender, s.trust,
       s.reliability, s.matches_played, s.fair_play_avg, now(), false,
       -- ages 21–35, fixed per player
       extract(year from now())::int - (21 + abs(hashtext(s.id::text)) % 15)
from seed s;

-- ---------------------------------------------------------------- pitches
-- Kayısı Arena and Kuzey Park are the two partner pitches for the pilot.
insert into public.pitches (id, name, city, district, lat, lng, phone, indoor, pitch_count, is_partner, status) values
  ('22222222-2222-4222-8222-000000000001', 'Kayısı Arena Halı Saha', 'Malatya', 'Battalgazi', 38.3552, 38.3095, '+904220000001', true,  3, true,  'approved'),
  ('22222222-2222-4222-8222-000000000002', 'Kuzey Park Halı Saha',   'Malatya', 'Yeşilyurt',  38.3621, 38.3012, '+904220000002', false, 2, true,  'approved'),
  ('22222222-2222-4222-8222-000000000003', 'Yeşil Vadi Halı Saha',   'Malatya', 'Battalgazi', 38.3401, 38.3301, '+904220000003', true,  1, false, 'approved'),
  ('22222222-2222-4222-8222-000000000004', 'Fırat Arena',            'Malatya', 'Yeşilyurt',  38.3702, 38.2851, '+904220000004', false, 2, false, 'approved');

-- ---------------------------------------------------------------- matches (Phase 3)
-- Inserted directly (not via create_match) so statuses/timestamps are exactly what Explore,
-- MapView and MatchDetail need to render every state. IDs use a distinct '66666666'/'77777777'
-- prefix so they never collide with the throwaway fixtures pgTAP tests create and roll back.
insert into public.matches (
  id, organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
  pitch_price_kurus, seat_price_kurus, service_fee_kurus, women_only, join_deadline, status
) values
  -- nearly full, partner pitch (Kayısı Arena) -> auto-confirms once min_players is hit
  ('66666666-6666-4666-8666-000000000001', '11111111-1111-4111-8111-000000000001', '22222222-2222-4222-8222-000000000001',
   now() + interval '1 day', now() + interval '1 day 1 hour', '7v7', 14, 12, 280000, 20000, 1500, false,
   now() + interval '21 hours', 'open'),
  -- open, well short of threshold, non-partner pitch (Fırat Arena)
  ('66666666-6666-4666-8666-000000000002', '11111111-1111-4111-8111-000000000004', '22222222-2222-4222-8222-000000000004',
   now() + interval '2 days', now() + interval '2 days 1 hour', '6v6', 12, 10, 216000, 18000, 1500, false,
   now() + interval '45 hours', 'open'),
  -- women-only, organized by the only seeded female player
  ('66666666-6666-4666-8666-000000000003', '11111111-1111-4111-8111-000000000009', '22222222-2222-4222-8222-000000000001',
   now() + interval '3 days', now() + interval '3 days 1 hour', '7v7', 14, 12, 280000, 20000, 1500, true,
   now() + interval '69 hours', 'open'),
  -- confirmed, partner pitch (Kuzey Park)
  ('66666666-6666-4666-8666-000000000004', '11111111-1111-4111-8111-000000000001', '22222222-2222-4222-8222-000000000002',
   now() + interval '5 days', now() + interval '5 days 1 hour', '6v6', 12, 10, 216000, 18000, 1500, false,
   now() + interval '117 hours', 'confirmed'),
  -- booking window open, non-partner pitch (Yeşil Vadi)
  ('66666666-6666-4666-8666-000000000005', '11111111-1111-4111-8111-000000000002', '22222222-2222-4222-8222-000000000003',
   now() + interval '2 days', now() + interval '2 days 1 hour', '7v7', 14, 12, 280000, 20000, 1500, false,
   now() + interval '45 hours', 'booking');

update public.matches set booking_deadline = now() + interval '90 minutes'
  where id = '66666666-6666-4666-8666-000000000005';

insert into public.participants (id, match_id, user_id, status, is_organizer) values
  -- match 1: organizer + 10 others reserved (11/14, 1 short of the 12 threshold)
  ('77777777-7777-4777-8777-000000000001', '66666666-6666-4666-8666-000000000001', '11111111-1111-4111-8111-000000000001', 'reserved', true),
  ('77777777-7777-4777-8777-000000000002', '66666666-6666-4666-8666-000000000001', '11111111-1111-4111-8111-000000000002', 'reserved', false),
  ('77777777-7777-4777-8777-000000000003', '66666666-6666-4666-8666-000000000001', '11111111-1111-4111-8111-000000000003', 'reserved', false),
  ('77777777-7777-4777-8777-000000000004', '66666666-6666-4666-8666-000000000001', '11111111-1111-4111-8111-000000000004', 'reserved', false),
  ('77777777-7777-4777-8777-000000000041', '66666666-6666-4666-8666-000000000001', '11111111-1111-4111-8111-000000000005', 'reserved', false),
  ('77777777-7777-4777-8777-000000000005', '66666666-6666-4666-8666-000000000001', '11111111-1111-4111-8111-000000000006', 'reserved', false),
  ('77777777-7777-4777-8777-000000000006', '66666666-6666-4666-8666-000000000001', '11111111-1111-4111-8111-000000000007', 'reserved', false),
  ('77777777-7777-4777-8777-000000000007', '66666666-6666-4666-8666-000000000001', '11111111-1111-4111-8111-000000000008', 'reserved', false),
  ('77777777-7777-4777-8777-000000000008', '66666666-6666-4666-8666-000000000001', '11111111-1111-4111-8111-000000000010', 'reserved', false),
  ('77777777-7777-4777-8777-000000000009', '66666666-6666-4666-8666-000000000001', '11111111-1111-4111-8111-000000000011', 'reserved', false),
  ('77777777-7777-4777-8777-000000000010', '66666666-6666-4666-8666-000000000001', '11111111-1111-4111-8111-000000000012', 'reserved', false),
  -- match 2: organizer + 6 others reserved (7/12)
  ('77777777-7777-4777-8777-000000000011', '66666666-6666-4666-8666-000000000002', '11111111-1111-4111-8111-000000000004', 'reserved', true),
  ('77777777-7777-4777-8777-000000000012', '66666666-6666-4666-8666-000000000002', '11111111-1111-4111-8111-000000000005', 'reserved', false),
  ('77777777-7777-4777-8777-000000000013', '66666666-6666-4666-8666-000000000002', '11111111-1111-4111-8111-000000000006', 'reserved', false),
  ('77777777-7777-4777-8777-000000000014', '66666666-6666-4666-8666-000000000002', '11111111-1111-4111-8111-000000000007', 'reserved', false),
  ('77777777-7777-4777-8777-000000000015', '66666666-6666-4666-8666-000000000002', '11111111-1111-4111-8111-000000000008', 'reserved', false),
  ('77777777-7777-4777-8777-000000000016', '66666666-6666-4666-8666-000000000002', '11111111-1111-4111-8111-000000000010', 'reserved', false),
  ('77777777-7777-4777-8777-000000000017', '66666666-6666-4666-8666-000000000002', '11111111-1111-4111-8111-000000000012', 'reserved', false),
  -- match 3: just the organizer so far
  ('77777777-7777-4777-8777-000000000018', '66666666-6666-4666-8666-000000000003', '11111111-1111-4111-8111-000000000009', 'reserved', true),
  -- match 4 (confirmed): organizer + 9 others reserved (10/12, three checked in already)
  ('77777777-7777-4777-8777-000000000019', '66666666-6666-4666-8666-000000000004', '11111111-1111-4111-8111-000000000001', 'checked_in', true),
  ('77777777-7777-4777-8777-000000000020', '66666666-6666-4666-8666-000000000004', '11111111-1111-4111-8111-000000000002', 'checked_in', false),
  ('77777777-7777-4777-8777-000000000021', '66666666-6666-4666-8666-000000000004', '11111111-1111-4111-8111-000000000003', 'checked_in', false),
  ('77777777-7777-4777-8777-000000000022', '66666666-6666-4666-8666-000000000004', '11111111-1111-4111-8111-000000000004', 'reserved', false),
  ('77777777-7777-4777-8777-000000000023', '66666666-6666-4666-8666-000000000004', '11111111-1111-4111-8111-000000000005', 'reserved', false),
  ('77777777-7777-4777-8777-000000000024', '66666666-6666-4666-8666-000000000004', '11111111-1111-4111-8111-000000000006', 'reserved', false),
  ('77777777-7777-4777-8777-000000000025', '66666666-6666-4666-8666-000000000004', '11111111-1111-4111-8111-000000000007', 'reserved', false),
  ('77777777-7777-4777-8777-000000000026', '66666666-6666-4666-8666-000000000004', '11111111-1111-4111-8111-000000000008', 'reserved', false),
  ('77777777-7777-4777-8777-000000000027', '66666666-6666-4666-8666-000000000004', '11111111-1111-4111-8111-000000000010', 'reserved', false),
  ('77777777-7777-4777-8777-000000000028', '66666666-6666-4666-8666-000000000004', '11111111-1111-4111-8111-000000000011', 'reserved', false),
  -- match 5 (booking): organizer + 11 others reserved (12/14, threshold met -> booking)
  ('77777777-7777-4777-8777-000000000029', '66666666-6666-4666-8666-000000000005', '11111111-1111-4111-8111-000000000002', 'reserved', true),
  ('77777777-7777-4777-8777-000000000030', '66666666-6666-4666-8666-000000000005', '11111111-1111-4111-8111-000000000001', 'reserved', false),
  ('77777777-7777-4777-8777-000000000031', '66666666-6666-4666-8666-000000000005', '11111111-1111-4111-8111-000000000003', 'reserved', false),
  ('77777777-7777-4777-8777-000000000032', '66666666-6666-4666-8666-000000000005', '11111111-1111-4111-8111-000000000004', 'reserved', false),
  ('77777777-7777-4777-8777-000000000033', '66666666-6666-4666-8666-000000000005', '11111111-1111-4111-8111-000000000005', 'reserved', false),
  ('77777777-7777-4777-8777-000000000034', '66666666-6666-4666-8666-000000000005', '11111111-1111-4111-8111-000000000006', 'reserved', false),
  ('77777777-7777-4777-8777-000000000035', '66666666-6666-4666-8666-000000000005', '11111111-1111-4111-8111-000000000007', 'reserved', false),
  ('77777777-7777-4777-8777-000000000036', '66666666-6666-4666-8666-000000000005', '11111111-1111-4111-8111-000000000008', 'reserved', false),
  ('77777777-7777-4777-8777-000000000037', '66666666-6666-4666-8666-000000000005', '11111111-1111-4111-8111-000000000010', 'reserved', false),
  ('77777777-7777-4777-8777-000000000038', '66666666-6666-4666-8666-000000000005', '11111111-1111-4111-8111-000000000011', 'reserved', false),
  ('77777777-7777-4777-8777-000000000039', '66666666-6666-4666-8666-000000000005', '11111111-1111-4111-8111-000000000012', 'reserved', false),
  ('77777777-7777-4777-8777-000000000040', '66666666-6666-4666-8666-000000000005', '11111111-1111-4111-8111-000000000009', 'reserved', false)
on conflict do nothing;

-- Owner mode (10l): Selim runs Kayısı Arena (partner) and has posted two empty hours for tomorrow,
-- 17:00 and 18:00 Istanbul on "Saha 1" (always ≥ 12 h away, so players can book them).
insert into public.pitch_owners (pitch_id, user_id, status, role, verified_at) values
  ('22222222-2222-4222-8222-000000000001', '11111111-1111-4111-8111-000000000005', 'verified', 'sahip', now())
on conflict do nothing;
insert into public.pitch_slots (pitch_id, field_label, starts_at, ends_at, price_kurus, created_by)
select '22222222-2222-4222-8222-000000000001', 'Saha 1', h, h + interval '1 hour', 240000, '11111111-1111-4111-8111-000000000005'
from (select ((date_trunc('day', now() at time zone 'Europe/Istanbul') + make_interval(days => 1, hours => hr)) at time zone 'Europe/Istanbul') as h
      from generate_series(17, 18) hr) t
on conflict do nothing;

-- Check-in signing secret. Every environment needs its own; this value is local-only.
insert into private.secrets (key, value)
values ('checkin_hmac', md5(gen_random_uuid()::text) || md5(gen_random_uuid()::text))
on conflict (key) do nothing;
