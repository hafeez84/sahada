-- Admin review, owner claims, owner-hosted matches, pitch reports (0020, 0021). Run with: supabase test db
begin;
select plan(21);

\set emre  '11111111-1111-4111-8111-000000000001'
\set mert  '11111111-1111-4111-8111-000000000002'
\set onur  '11111111-1111-4111-8111-000000000004'
\set kuzey '22222222-2222-4222-8222-000000000002'

-- The e2e suite claims/approves Kuzey Park and reports pitches in the same local DB; start clean
-- (all of this is rolled back at the end).
delete from public.pitch_reports;
delete from public.pitch_owners;
update public.pitches set status = 'approved', field_labels = '{}', verified_at = null where id = :'kuzey';

-- ---------------------------------------------------------------- profile guard
insert into auth.users (id, aud, role, phone) values ('ffffffff-ffff-4fff-8fff-000000000001', 'authenticated', 'authenticated', '905329999999');
set local role authenticated;
set local request.jwt.claims = '{"sub":"ffffffff-ffff-4fff-8fff-000000000001","role":"authenticated"}';
insert into public.profiles (id, first_name, last_name, kvkk_accepted_at, trust, is_admin, matches_played, positions, birth_year)
values ('ffffffff-ffff-4fff-8fff-000000000001', 'Sahte', 'Admin', now(), 'trusted_organizer', true, 99, '{forward}', 1995);
reset role; reset request.jwt.claims;
select is((select (trust, is_admin, matches_played)::text from public.profiles where id = 'ffffffff-ffff-4fff-8fff-000000000001'),
  '(new,f,0)', 'a new profile cannot give itself trust, admin or stats');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select throws_ok($$update public.profiles set is_admin = true where id = '11111111-1111-4111-8111-000000000004'$$,
  'not allowed', 'a user cannot make themselves admin');
-- ---------------------------------------------------------------- claim + admin review
select lives_ok($$select public.claim_pitch('22222222-2222-4222-8222-000000000002', 'Sahanın işletmecisiyim')$$, 'Onur claims Kuzey Park');
select throws_ok($$select public.admin_queue()$$, 'not_admin', 'non-admins cannot see the review queue');
select throws_ok($$select public.create_match('22222222-2222-4222-8222-000000000002'::uuid, now() + interval '3 days', '7v7', 280000, p_as_owner => true)$$,
  'field_required', 'a pending claim prepares owner matches too (drafts, 0066)');
reset role; reset request.jwt.claims;

update public.profiles set is_admin = true where id = :'emre';
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select ok((select jsonb_array_length(public.admin_queue() -> 'claims') = 1), 'the admin sees the pending claim');
select lives_ok($$select public.admin_review_claim('22222222-2222-4222-8222-000000000002', '11111111-1111-4111-8111-000000000004', true)$$, 'admin verifies the claim');
reset role; reset request.jwt.claims;
select is((select status from public.pitch_owners where pitch_id = :'kuzey' and user_id = :'onur'), 'verified', 'claim is verified');
select ok((select verified_at is not null from public.pitches where id = :'kuzey'), 'an owned pitch counts as verified');

-- ---------------------------------------------------------------- owner edits + owner-hosted matches
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select throws_ok($$select public.update_owned_pitch('22222222-2222-4222-8222-000000000002', null, 2, '{A,B}', false)$$, 'not_owner', 'only the owner edits the pitch');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select throws_ok($$select public.update_owned_pitch('22222222-2222-4222-8222-000000000002', null, 2, '{A}', false)$$, 'invalid_field_labels', 'one label per field');
select lives_ok($$select public.update_owned_pitch('22222222-2222-4222-8222-000000000002', '+904221112233', 2, '{A,B}', false)$$, 'owner sets phone and field names');
select throws_ok($$select public.create_match('22222222-2222-4222-8222-000000000002'::uuid, now() + interval '3 days', '7v7', 280000, p_as_owner => true)$$,
  'field_required', 'a two-field pitch needs the field picked');
select public.create_match('22222222-2222-4222-8222-000000000002'::uuid, now() + interval '3 days', '7v7', 280000, p_as_owner => true, p_field_label => 'A') as owner_match \gset
select throws_ok($$select public.create_match('22222222-2222-4222-8222-000000000002'::uuid, now() + interval '3 days 30 minutes', '7v7', 280000, p_as_owner => true, p_field_label => 'A')$$,
  'field_time_conflict', 'the same field cannot be booked twice at once');
select lives_ok($$select public.create_match('22222222-2222-4222-8222-000000000002'::uuid, now() + interval '3 days', '7v7', 280000, p_as_owner => true, p_field_label => 'B')$$,
  'another field at the same time is fine');
reset role; reset request.jwt.claims;
select is((select count(*)::int from public.participants where match_id = :'owner_match'), 0, 'the owner does not take a seat');
select is((select phone_source from public.pitches where id = :'kuzey'), 'owner', 'the owner phone is authoritative');

-- 12 players reach the threshold: confirmed straight away, no booking window.
insert into public.participants (match_id, user_id, status)
  select :'owner_match', id, 'reserved' from public.profiles where id <> :'onur' and deleted_at is null limit 12;
select is(public.run_lifecycle_for_match(:'owner_match'), 'confirmed'::match_status_t, 'owner-hosted matches skip the booking step');

-- ---------------------------------------------------------------- pitch reports
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select public.report_pitch('22222222-2222-4222-8222-000000000003', 'closed', 'Kapanmış');
reset role; reset request.jwt.claims;
-- Reports are not readable by app users (no select policy); read the id as the table owner.
select id as report_id from public.pitch_reports limit 1 \gset
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select public.admin_resolve_pitch_report(:'report_id', 'hide_pitch');
select ok(exists (select 1 from public.admin_coverage() c where c ->> 'city' = 'Malatya'), 'coverage lists Malatya');
reset role; reset request.jwt.claims;
select is((select status from public.pitches where id = '22222222-2222-4222-8222-000000000003'), 'rejected', 'a confirmed "closed" report hides the pitch');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select public.create_match('22222222-2222-4222-8222-000000000001'::uuid, now() + interval '6 days', '5v5', 0) as free_match \gset
reset role; reset request.jwt.claims;
select is((select seat_price_kurus from public.matches where id = :'free_match'), 0, 'a free pitch makes a match with no seat price');

select * from finish();
rollback;
