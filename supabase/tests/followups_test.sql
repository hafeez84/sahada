-- 0072: renamed fields keep their matches, cancel reasons, crew invites. Run with: supabase test db
begin;
select plan(11);

\set onur  '11111111-1111-4111-8111-000000000004'
\set selim '11111111-1111-4111-8111-000000000005'
\set can   '11111111-1111-4111-8111-000000000006'
\set kuzey '22222222-2222-4222-8222-000000000002'

delete from public.pitch_owners;
insert into public.pitch_owners (pitch_id, user_id, status, role, verified_at) values (:'kuzey', :'onur', 'verified', 'sahip', now());
update public.pitches set field_labels = '{A,B}', pitch_count = 2 where id = :'kuzey';
create temp table t as select date_trunc('hour', now()) + interval '3 days' as h;
grant select on t to authenticated;
insert into public.crews (id, name, owner_id) values ('eeeeeeee-eeee-4eee-8eee-000000000072', 'Salı Ekibi', :'onur');
insert into public.crew_members (crew_id, user_id) values
  ('eeeeeeee-eeee-4eee-8eee-000000000072', :'onur'), ('eeeeeeee-eeee-4eee-8eee-000000000072', :'selim'), ('eeeeeeee-eeee-4eee-8eee-000000000072', :'can');

-- ---------------------------------------------------------------- field renames
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
create temp table m on commit drop as
  select public.create_match(:'kuzey', (select h from t), '7v7', 240000, p_as_owner => true, p_field_label => 'B') as id;
select lives_ok($$select public.update_owned_pitch('22222222-2222-4222-8222-000000000002', null, 2, '{A,Çim}', false)$$, 'B is renamed Çim');
select is((select field_label from public.matches where id = (select id from m)), 'Çim', 'the upcoming match moves to the new name');
select throws_ok($$select public.update_owned_pitch('22222222-2222-4222-8222-000000000002', null, 1, '{A}', false)$$,
  'field_in_use', 'a field with upcoming matches cannot be removed');
select is((select field_labels::text from public.pitches where id = :'kuzey'), '{A,Çim}', 'and nothing changed');

-- ---------------------------------------------------------------- crew invites
select is(public.invite_crew((select id from m), 'eeeeeeee-eeee-4eee-8eee-000000000072'), 2, 'the other two crew members are told');
select is(public.invite_crew((select id from m), 'eeeeeeee-eeee-4eee-8eee-000000000072'), 0, 'once per match');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000005","role":"authenticated"}';
select throws_ok($$select public.invite_crew((select id from m), 'eeeeeeee-eeee-4eee-8eee-000000000072')$$,
  'not_organizer', 'only the organizer invites');

-- ---------------------------------------------------------------- cancel reasons
reset role;
insert into public.participants (match_id, user_id, status)
  select id, :'selim', 'cancelled_late' from public.matches where pitch_id <> :'kuzey' and status = 'open' limit 1;
create temp table left_match on commit drop as select match_id from public.participants where user_id = :'selim' and status = 'cancelled_late' limit 1;
grant select on left_match to authenticated;
set local role authenticated;
select lives_ok($$select public.log_cancel_reason((select match_id from left_match), 'injury')$$, 'a player who left says why');
select throws_ok($$select public.log_cancel_reason((select match_id from left_match), 'bored')$$, 'invalid_reason', 'only the listed reasons');
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000006","role":"authenticated"}';
select throws_ok($$select public.log_cancel_reason((select match_id from left_match), 'plans')$$, 'not_cancelled', 'only someone who left');
reset role;
select is((select payload ->> 'reason' from public.events where type = 'cancel_reason' and user_id = :'selim'), 'injury', 'the reason is kept');

select * from finish();
rollback;
