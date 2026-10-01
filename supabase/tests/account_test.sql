-- delete_account (0003_auth.sql, 0015_delete_account_sessions.sql). Run with: supabase test db
begin;
select plan(5);

\set u '11111111-1111-4111-8111-000000000012'
insert into auth.sessions (id, user_id, created_at, updated_at) values (gen_random_uuid(), :'u', now(), now());

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000012","role":"authenticated"}';
select public.delete_account();
reset role;
reset request.jwt.claims;

select is((select first_name from public.profiles where id = :'u'), 'Silinmiş', 'the profile is anonymised');
select is((select phone from auth.users where id = :'u'), 'deleted:' || :'u', 'the phone is replaced by a tombstone');
select is((select count(*)::int from auth.identities where user_id = :'u'), 0, 'the login identity is removed');
select is((select count(*)::int from auth.sessions where user_id = :'u'), 0, 'every session is revoked');
select ok((select banned_until is null from auth.users where id = :'u'), 'not banned (a ban makes /logout fail and the app keep its session)');

select * from finish();
rollback;
