-- Several owners per pitch: Sahip / Yönetici (0060). Run with: supabase test db
begin;
select plan(14);

\set emre  '11111111-1111-4111-8111-000000000001'
\set mert  '11111111-1111-4111-8111-000000000002'
\set burak '11111111-1111-4111-8111-000000000003'
\set onur  '11111111-1111-4111-8111-000000000004'
\set kuzey '22222222-2222-4222-8222-000000000002'

delete from public.pitch_owners;
update public.profiles set is_admin = true where id = :'emre';

-- Mert claims Kuzey Park first; the admin approves: he is the Sahip, his field names apply.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select public.claim_pitch(:'kuzey', null, array['A', 'B']);
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select public.admin_review_claim(:'kuzey', :'mert', true);
reset role;
select is((select role from public.pitch_owners where pitch_id = :'kuzey' and user_id = :'mert'), 'sahip', 'first approved claim is the Sahip');
select is((select field_labels from public.pitches where id = :'kuzey'), array['A', 'B'], 'the Sahip''s field names apply');

-- Onur claims next: the Sahip is told, the admin sees it as waiting for the Sahip.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select public.claim_pitch(:'kuzey', 'Akşam sorumlusuyum', array['X']);
select throws_ok($$select public.owner_review_claim('22222222-2222-4222-8222-000000000002', '11111111-1111-4111-8111-000000000004', true)$$,
  'P0001', 'not_sahip', 'a claimant cannot approve himself');
reset role;
select is((select count(*)::int from public.notifications where user_id = :'mert' and type = 'owner_claim'), 1, 'the Sahip gets the claim');
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select is((select (c ->> 'atSahip')::boolean from jsonb_array_elements(public.admin_queue() -> 'claims') c
  where c ->> 'userId' = '11111111-1111-4111-8111-000000000004'), true, 'admin queue marks it as waiting for the Sahip');

-- The Sahip approves Onur: Yönetici; field names stay the Sahip's.
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select public.owner_review_claim(:'kuzey', :'onur', true);
reset role;
select is((select role from public.pitch_owners where pitch_id = :'kuzey' and user_id = :'onur'), 'yonetici', 'later claim becomes Yönetici');
select is((select field_labels from public.pitches where id = :'kuzey'), array['A', 'B'], 'a Yönetici''s field names are ignored');

-- A Yönetici manages the pitch but cannot remove people.
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select is((public.pitch_team(:'kuzey') ->> 'iAmSahip')::boolean, false, 'Yönetici sees the team, not as Sahip');
select throws_ok($$select public.owner_remove('22222222-2222-4222-8222-000000000002', '11111111-1111-4111-8111-000000000002')$$,
  'P0001', 'not_sahip', 'a Yönetici cannot remove the Sahip');

-- Burak claims, the Sahip rejects, Burak escalates to the admin.
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select public.claim_pitch(:'kuzey');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select public.owner_review_claim(:'kuzey', :'burak', false);
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000003","role":"authenticated"}';
select public.escalate_claim(:'kuzey');
reset role;
select is((select (status, escalated)::text from public.pitch_owners where pitch_id = :'kuzey' and user_id = :'burak'), '(pending,t)', 'escalated claim is pending for the admin');
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select is((select jsonb_array_length(public.pitch_team(:'kuzey') -> 'claims')), 0, 'escalated claims leave the Sahip''s list');

-- The Sahip removes the Yönetici; then hands over on account deletion.
select public.owner_remove(:'kuzey', :'onur');
reset role;
select is((select count(*)::int from public.pitch_owners where pitch_id = :'kuzey' and user_id = :'onur'), 0, 'Sahip removes a Yönetici');

insert into public.pitch_owners (pitch_id, user_id, status, role, verified_at) values (:'kuzey', :'onur', 'verified', 'yonetici', now());
update public.profiles set deleted_at = now() where id = :'mert';
select is((select role from public.pitch_owners where pitch_id = :'kuzey' and user_id = :'onur'), 'sahip', 'deleted Sahip hands over to the Yönetici');
select is((select count(*)::int from public.pitch_owners where user_id = :'mert'), 0, 'deleted account leaves its pitches');

select * from finish();
rollback;
