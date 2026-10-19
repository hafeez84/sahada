-- Sign-up owner claims carry field names, applied on verification (0054). Run with: supabase test db
begin;
select plan(6);

\set emre  '11111111-1111-4111-8111-000000000001'
\set onur  '11111111-1111-4111-8111-000000000004'
\set kuzey '22222222-2222-4222-8222-000000000002'

delete from public.pitch_owners;
update public.pitches set status = 'approved', field_labels = '{}', pitch_count = 1 where id = :'kuzey';
update public.profiles set is_admin = true where id = :'emre';

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select throws_ok($$select public.claim_pitch('22222222-2222-4222-8222-000000000002', null, '{A,a}')$$, 'invalid_field_labels', 'field names must differ');
select throws_ok($$select public.claim_pitch('22222222-2222-4222-8222-000000000002', null, array[repeat('x', 21)])$$, 'invalid_field_labels', 'field names are at most 20 characters');
select lives_ok($$select public.claim_pitch('22222222-2222-4222-8222-000000000002', 'İşletmeciyim', '{" Saha 1 ","Saha 2","Kapalı"}')$$, 'owner claims with three fields');
select lives_ok($$select public.claim_pitch('22222222-2222-4222-8222-000000000003')$$, 'the old two-argument call still works');
reset role; reset request.jwt.claims;
select is((select field_labels from public.pitches where id = :'kuzey'), '{}'::text[], 'names wait until the claim is verified');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select public.admin_review_claim(:'kuzey', :'onur', true);
reset role; reset request.jwt.claims;
select is((select (field_labels, pitch_count)::text from public.pitches where id = :'kuzey'), '("{""Saha 1"",""Saha 2"",Kapalı}",3)', 'verifying applies the names and the field count');

select * from finish();
rollback;
