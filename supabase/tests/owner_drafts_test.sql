-- Pitch admins before approval: pending hours, draft matches, publish and discard (0066). Run with: supabase test db
begin;
select plan(42);

\set emre  '11111111-1111-4111-8111-000000000001'
\set onur  '11111111-1111-4111-8111-000000000004'
\set selim '11111111-1111-4111-8111-000000000005'
\set can   '11111111-1111-4111-8111-000000000006'
\set kuzey '22222222-2222-4222-8222-000000000002'
\set vadi  '22222222-2222-4222-8222-000000000003'

delete from public.pitch_owners;
update public.pitches set field_labels = '{}', pitch_count = 2, is_partner = false where id in (:'kuzey', :'vadi');
update public.profiles set is_admin = true where id = :'emre';
create temp table t as select date_trunc('hour', now()) + interval '3 days' as h;
grant select on t to authenticated;

-- ---------------------------------------------------------------- admin-only profile
-- A new insert path needs a fresh auth user; one without a birth year signs up as an admin.
insert into auth.users (id, aud, role, phone) values ('ffffffff-ffff-4fff-8fff-000000000002', 'authenticated', 'authenticated', '905329999998');
select lives_ok($$insert into public.profiles (id, first_name, last_name, city, kvkk_accepted_at, is_player)
  values ('ffffffff-ffff-4fff-8fff-000000000002', 'Saha', 'Yöneticisi', 'Malatya', now(), false)$$, 'an admin profile needs no birth year');
select throws_ok($$update public.profiles set is_player = true where id = 'ffffffff-ffff-4fff-8fff-000000000002'$$,
  'P0001', 'invalid_birth_year', 'becoming a player needs the birth year');
select throws_ok($$insert into public.profiles (id, first_name, last_name, kvkk_accepted_at)
  values ('ffffffff-ffff-4fff-8fff-000000000002', 'Oyuncu', 'Adayı', now())$$,
  'P0001', 'invalid_birth_year', 'players still need it');

-- ---------------------------------------------------------------- Onur prepares Kuzey Park (no Sahip yet)
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select public.claim_pitch(:'kuzey', 'Sahibiyim', '{A,B}');
select is(public.post_slots(:'kuzey', (select jsonb_build_array(jsonb_build_object('field', 'A', 'startsAt', h, 'priceKurus', 240000)) from t)),
  1, 'a pending claimant posts an hour on the claim''s fields, Partner or not');
select ok(public.create_match(:'kuzey', (select h + interval '2 hours' from t), '7v7', 240000, p_as_owner => true, p_field_label => 'B') is not null,
  'and prepares an owner match');
select is((select count(*)::int from public.matches where organizer_id = :'onur' and status = 'draft'), 1, 'the match is a draft');
select is((public.owner_match((select id from public.matches where organizer_id = :'onur' and status = 'draft')) ->> 'pitchPriceKurus')::int,
  240000, 'the owner match shows its price');
select is(jsonb_array_length(public.owner_week(:'kuzey') -> 'matches'), 1, 'Bugün shows the draft to its maker');
select is((public.owner_week(:'kuzey') -> 'slots' -> 0 ->> 'pending')::boolean, true, 'and the hour as pending');
select is(public.owner_import_start(:'kuzey'), array['A', 'B'], 'a pending claimant imports a schedule, with the claim''s fields');

set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select is((select count(*)::int from public.pitch_slots where pitch_id = :'kuzey'), 0, 'players cannot see a pending hour');
select throws_ok($$select public.reserve_seat((select id from public.matches where organizer_id = '11111111-1111-4111-8111-000000000004' and status = 'draft'))$$,
  'P0001', 'match_not_joinable', 'nor join a draft');
select isnt(public.get_pitch(:'kuzey', 38.35, 38.31) -> 'lastMatch' ->> 'pitchPriceKurus', '240000', 'nor see it as the pitch''s last match');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';

-- ---------------------------------------------------------------- approval publishes
select lives_ok($$select public.admin_review_claim('22222222-2222-4222-8222-000000000002', '11111111-1111-4111-8111-000000000004', true)$$, 'admin approves');
reset role; reset request.jwt.claims;
select is((select count(*)::int from public.pitch_slots where pitch_id = :'kuzey' and not pending), 1, 'the hour goes public');
select is((select count(*)::int from public.matches where organizer_id = :'onur' and owner_hosted and field_label = 'B' and status in ('open', 'confirmed')), 1, 'the match opens');
select is((select body from public.notifications where user_id = :'onur' and type = 'owner_published'),
  '1 boş saat ve 1 maç artık oyunculara açık.', 'Onur is told what went live');

-- ---------------------------------------------------------------- a Yönetici claim goes to the Sahip
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000006","role":"authenticated"}';
select public.claim_pitch(:'kuzey', 'Akşamları ben bakıyorum');
select is(jsonb_array_length(public.owner_week(:'kuzey') -> 'matches'), 0, 'a pending Yönetici does not see others'' matches');
select public.post_slots(:'kuzey', (select jsonb_build_array(jsonb_build_object('field', 'A', 'startsAt', h + interval '5 hours', 'priceKurus', 240000)) from t));
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select lives_ok($$select public.owner_review_claim('22222222-2222-4222-8222-000000000002', '11111111-1111-4111-8111-000000000006', true)$$,
  'the Sahip approves the Yönetici');
reset role; reset request.jwt.claims;
select is((select count(*)::int from public.pitch_slots where created_by = :'can' and not pending), 1, 'and the Yönetici''s hour goes public');
select is((select body from public.notifications where user_id = :'can' and type = 'owner_published'),
  '1 boş saat artık oyunculara açık.', 'the push leaves out "0 maç"');

-- ---------------------------------------------------------------- rejection discards
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000005","role":"authenticated"}';
select public.claim_pitch(:'vadi', 'Benim saham');
select public.post_slots(:'vadi', (select jsonb_build_array(jsonb_build_object('field', 'Saha 1', 'startsAt', h, 'priceKurus', 1)) from t));
select public.create_match(:'vadi', (select h + interval '2 hours' from t), '7v7', 1, p_as_owner => true, p_field_label => 'Saha 2');
select throws_ok($$select public.claim_prepared('22222222-2222-4222-8222-000000000003', '11111111-1111-4111-8111-000000000005')$$,
  'P0001', 'not_allowed', 'a claimant cannot read the review summary');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select is(public.claim_prepared(:'vadi', :'selim') - 'isPlayer' - 'fields', '{"hours":1,"matches":1}'::jsonb, 'the admin sees what approval publishes');
select throws_ok($$select public.delete_draft((select id from public.matches where organizer_id = '11111111-1111-4111-8111-000000000005' and status = 'draft'))$$,
  'P0001', 'not_draft', 'only its maker deletes a draft');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000005","role":"authenticated"}';
select lives_ok($$select public.delete_draft((select id from public.matches where organizer_id = '11111111-1111-4111-8111-000000000005' and status = 'draft'))$$,
  'the maker deletes their draft');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select public.admin_review_claim(:'vadi', :'selim', false);
reset role; reset request.jwt.claims;
select is((select count(*)::int from public.pitch_slots where created_by = :'selim' and pending)
          + (select count(*)::int from public.matches where organizer_id = :'selim' and status = 'draft'), 0,
  'rejection removes the hours and drafts');
select is((select body from public.notifications where user_id = :'selim' and type = 'owner_rejected'),
  'Sahada ekibi talebini onaylamadı. Bir yanlışlık varsa bize yaz.', 'an admin rejection is pushed too (0071)');

-- ---------------------------------------------------------------- the hosting owner hears about their match (0070)
update public.matches set status = 'confirmed' where organizer_id = :'onur' and owner_hosted and status = 'open';
select is((select count(*)::int from public.notifications where user_id = :'onur' and type = 'owner_match_confirmed'), 1,
  'the owner hosting a match is told when it is confirmed');
update public.matches set status = 'cancelled', cancelled_reason = 'not_filled' where organizer_id = :'onur' and owner_hosted and status = 'confirmed';
select is((select count(*)::int from public.notifications where user_id = :'onur' and type = 'owner_match_unfilled'), 1,
  'and when it does not fill');
-- Back to open for the Monday reminder below.
update public.matches set status = 'open', cancelled_reason = null where organizer_id = :'onur' and owner_hosted and cancelled_reason = 'not_filled';

-- ---------------------------------------------------------------- Monday reminder, Partner or not (0069: no matches → reminder)
select public.run_owner_week_reminder();
select is((select count(*)::int from public.notifications where user_id = :'onur' and type = 'owner_post_hours'), 0,
  'a pitch with a match this week gets no Monday reminder');

update public.pitch_slots set match_id = (select id from public.matches where organizer_id = :'onur' and owner_hosted and status = 'open')
  where created_by = :'onur';
-- Co-owners run the pitch's matches together (0070): Can (approved Yönetici) cancels Onur's match; Selim cannot.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000005","role":"authenticated"}';
select throws_ok($$select public.organizer_cancel_match((select id from public.matches where organizer_id = '11111111-1111-4111-8111-000000000004' and owner_hosted and status = 'open'), null)$$,
  'P0001', 'not_organizer', 'someone who does not run the pitch cannot cancel its match');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000006","role":"authenticated"}';
select lives_ok($$select public.organizer_cancel_match((select id from public.matches where organizer_id = '11111111-1111-4111-8111-000000000004' and owner_hosted and status = 'open'), null)$$,
  'a co-owner cancels a match another owner opened');
reset role; reset request.jwt.claims;
select is((select count(*)::int from public.matches where organizer_id = :'onur' and owner_hosted and status = 'open'), 0, 'and it is cancelled');
select is((select body from public.notifications where user_id = :'onur' and type = 'owner_match_cancelled'),
  to_char((select h + interval '2 hours' from t) at time zone 'Europe/Istanbul', 'DD.MM HH24:MI') || ' · B maçını tesisin diğer yöneticisi iptal etti.',
  'the owner who opened it is told (0071)');
select is((select count(*)::int from public.pitch_slots where created_by = :'onur'), 0, 'its booked hour is deleted, not freed (0071)');
select is((select count(*)::int from public.notifications where type = 'hour_free'), 0, 'and no hour_free push');
update public.matches set status = 'cancelled' where pitch_id = :'kuzey' and starts_at > now();
select public.run_owner_week_reminder();
select is((select count(*)::int from public.notifications where user_id = :'onur' and type = 'owner_post_hours'), 1,
  'a non-Partner pitch with no matches gets it');
select is((select body from public.notifications where user_id = :'onur' and type = 'owner_post_hours'),
  'Söyle ya da programının fotoğrafını çek: AI maçlarını hazırlasın, oyuncular katılsın.', 'and it asks for matches');
select is((select count(*)::int from public.notifications where user_id = :'selim' and type = 'owner_post_hours'), 0,
  'a rejected claimant does not');

-- ---------------------------------------------------------------- 0071 gap fixes
-- The last price comes from the latest owner match (no more posted hours).
insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players, pitch_price_kurus, seat_price_kurus,
    service_fee_kurus, join_deadline, status, owner_hosted, field_label, created_at)
  select :'onur', :'kuzey', h + interval '30 hours', h + interval '31 hours', '7v7', 14, 12, 180000, 15000, 0, h + interval '27 hours', 'open', true, 'A',
    now() + interval '1 minute' from t;
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select is((public.owner_week(:'kuzey') ->> 'lastPriceKurus')::int, 180000, 'owner_week''s last price comes from the latest owner match');
reset role; reset request.jwt.claims;

-- The owner match limit: Selim claims Vadi again with 4 fields; the pitch still has pitch_count 1.
update public.pitches set pitch_count = 1 where id = :'vadi';
update public.pitch_owners set status = 'pending', field_labels = '{1,2,3,4}' where pitch_id = :'vadi' and user_id = :'selim';
insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players, pitch_price_kurus, seat_price_kurus,
    service_fee_kurus, join_deadline, status, owner_hosted, field_label)
  select :'selim', :'vadi', now() - make_interval(days => i), now() - make_interval(days => i) + interval '1 hour', '7v7', 14, 12, 0, 0, 0,
    now() - make_interval(days => i), 'draft', true, '1'
  from generate_series(1, 45) i;
select lives_ok($$select public.assert_owner_slot('11111111-1111-4111-8111-000000000005', '22222222-2222-4222-8222-000000000003', '2',
  now() + interval '100 days', now() + interval '100 days 1 hour')$$, 'past drafts do not count toward the owner match limit');
insert into public.matches (organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players, pitch_price_kurus, seat_price_kurus,
    service_fee_kurus, join_deadline, status, owner_hosted, field_label)
  select :'selim', :'vadi', now() + make_interval(days => 10 + i), now() + make_interval(days => 10 + i) + interval '1 hour', '7v7', 14, 12, 0, 0, 0,
    now() + make_interval(days => 9 + i), 'draft', true, '1'
  from generate_series(1, 12) i;
select lives_ok($$select public.assert_owner_slot('11111111-1111-4111-8111-000000000005', '22222222-2222-4222-8222-000000000003', '2',
  now() + interval '100 days', now() + interval '100 days 1 hour')$$, 'a pending claim''s 4 fields allow 40 upcoming matches, not 10');

select * from finish();
rollback;
