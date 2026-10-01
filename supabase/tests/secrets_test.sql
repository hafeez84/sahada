-- private.secrets / service_secret (0029). Run with: supabase test db
begin;
select plan(4);

insert into private.secrets (key, value) values ('TEST_SECRET', 's3cret');

select ok(not has_function_privilege('anon', 'public.service_secret(text)', 'execute'), 'signed-out users cannot read secrets');
select ok(not has_function_privilege('authenticated', 'public.service_secret(text)', 'execute'), 'signed-in users cannot read secrets');
select ok(not has_schema_privilege('authenticated', 'private', 'usage'), 'the private schema is closed to app users');
set local role service_role;
select is(public.service_secret('TEST_SECRET'), 's3cret', 'the service role (Edge Functions) can');
reset role;

select * from finish();
rollback;
