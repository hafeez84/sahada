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
  reliability, matches_played, fair_play_avg, kvkk_accepted_at, marketing_consent
)
select s.id, s.first_name, s.last_name, 'Malatya', s.position, s.level, s.gender, s.trust,
       s.reliability, s.matches_played, s.fair_play_avg, now(), false
from seed s;

-- ---------------------------------------------------------------- pitches
-- Kayısı Arena and Kuzey Park are the two partner pitches for the pilot.
insert into public.pitches (id, name, city, district, lat, lng, phone, indoor, pitch_count, is_partner, status) values
  ('22222222-2222-4222-8222-000000000001', 'Kayısı Arena Halı Saha', 'Malatya', 'Battalgazi', 38.3552, 38.3095, '+904220000001', true,  3, true,  'approved'),
  ('22222222-2222-4222-8222-000000000002', 'Kuzey Park Halı Saha',   'Malatya', 'Yeşilyurt',  38.3621, 38.3012, '+904220000002', false, 2, true,  'approved'),
  ('22222222-2222-4222-8222-000000000003', 'Yeşil Vadi Halı Saha',   'Malatya', 'Battalgazi', 38.3401, 38.3301, '+904220000003', true,  1, false, 'approved'),
  ('22222222-2222-4222-8222-000000000004', 'Fırat Arena',            'Malatya', 'Yeşilyurt',  38.3702, 38.2851, '+904220000004', false, 2, false, 'approved');

-- Check-in signing secret. Every environment needs its own; this value is local-only.
insert into private.secrets (key, value)
values ('checkin_hmac', md5(gen_random_uuid()::text) || md5(gen_random_uuid()::text))
on conflict (key) do nothing;
