-- report_user (0012_report_user.sql). Run with: supabase test db
begin;
select plan(4);

\set reporter '11111111-1111-4111-8111-000000000004'
\set reported '11111111-1111-4111-8111-000000000003'

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';

select public.report_user(:'reported'::uuid, 'no_show', '  ') as report_id \gset
reset role;
select is(
  (select reporter_id from public.reports where id = :'report_id'::uuid), :'reporter'::uuid,
  'the report is filed under the caller'
);
select is(
  (select details from public.reports where id = :'report_id'::uuid), null,
  'blank details are stored as null'
);

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select throws_ok(
  $$select public.report_user('11111111-1111-4111-8111-000000000004'::uuid, 'abusive')$$,
  'cannot_report_self', 'a user cannot report themselves'
);
reset role;
reset request.jwt.claims;
select ok(
  not has_function_privilege('anon', 'public.report_user(uuid, report_reason_t, text, uuid)', 'execute'),
  'signed-out users cannot call report_user'
);

select * from finish();
rollback;
