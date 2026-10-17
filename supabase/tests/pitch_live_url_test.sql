-- "Canlı izle" link per pitch (0045). Run with: supabase test db
begin;
select plan(7);

\set emre  '11111111-1111-4111-8111-000000000001'
\set mert  '11111111-1111-4111-8111-000000000002'
\set onur  '11111111-1111-4111-8111-000000000004'
\set kuzey '22222222-2222-4222-8222-000000000002'

delete from public.pitch_owners where pitch_id = :'kuzey';
insert into public.pitch_owners (pitch_id, user_id, status) values (:'kuzey', :'onur', 'verified');
update public.profiles set is_admin = (id = :'emre') where id in (:'emre', :'mert', :'onur');

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select throws_ok($$select public.set_pitch_live_url('22222222-2222-4222-8222-000000000002', 'https://varsistemi.com/canli/kuzey')$$,
  'not_owner', 'a player cannot set the live link');
reset role; reset request.jwt.claims;

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select throws_ok($$select public.set_pitch_live_url('22222222-2222-4222-8222-000000000002', 'http://varsistemi.com/canli')$$,
  'invalid_url', 'only https links');
select lives_ok($$select public.set_pitch_live_url('22222222-2222-4222-8222-000000000002', ' https://varsistemi.com/canli/kuzey ')$$,
  'the verified owner sets the live link');
select is(public.get_pitch('22222222-2222-4222-8222-000000000002', 41.0, 29.0) ->> 'liveUrl', 'https://varsistemi.com/canli/kuzey',
  'pitch details show the trimmed link');
reset role; reset request.jwt.claims;

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select lives_ok($$select public.set_pitch_live_url('22222222-2222-4222-8222-000000000002', '')$$, 'an admin clears it');
reset role; reset request.jwt.claims;
select is((select live_url from public.pitches where id = :'kuzey'), null, 'an empty link is stored as none');
select throws_ok($$update public.pitches set live_url = 'javascript:alert(1)' where id = '22222222-2222-4222-8222-000000000002'$$,
  '23514', null, 'the column only holds https links');

select * from finish();
rollback;
