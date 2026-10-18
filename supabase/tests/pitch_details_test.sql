-- Pitch facilities and photos (0051). Run with: supabase test db
begin;
select plan(11);

\set emre  '11111111-1111-4111-8111-000000000001'
\set mert  '11111111-1111-4111-8111-000000000002'
\set onur  '11111111-1111-4111-8111-000000000004'
\set kuzey '22222222-2222-4222-8222-000000000002'

delete from public.pitch_owners where pitch_id = :'kuzey';
insert into public.pitch_owners (pitch_id, user_id, status) values (:'kuzey', :'onur', 'verified');
update public.profiles set is_admin = (id = :'emre') where id in (:'emre', :'mert', :'onur');

-- ---------------------------------------------------------------- facilities
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select throws_ok($$select public.set_pitch_amenities('22222222-2222-4222-8222-000000000002', '{shower}')$$,
  'not_owner', 'a player cannot set the facilities');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('pitch-photos', '22222222-2222-4222-8222-000000000002/1.webp')$$,
  '42501', null, 'a player cannot upload pitch photos');
reset role; reset request.jwt.claims;

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000004","role":"authenticated"}';
select lives_ok($$select public.set_pitch_amenities('22222222-2222-4222-8222-000000000002', '{shower,parking,shower}')$$,
  'the verified owner sets the facilities');
select is(public.get_pitch('22222222-2222-4222-8222-000000000002', 41.0, 29.0) -> 'amenities', '["parking", "shower"]'::jsonb,
  'pitch details list them once, sorted');
select throws_ok($$select public.set_pitch_amenities('22222222-2222-4222-8222-000000000002', '{pool}')$$,
  '23514', null, 'an unknown facility is refused');

-- ---------------------------------------------------------------- photos
select lives_ok($$insert into storage.objects (bucket_id, name) values
  ('pitch-photos', '22222222-2222-4222-8222-000000000002/1.webp'), ('pitch-photos', '22222222-2222-4222-8222-000000000002/2.webp'),
  ('pitch-photos', '22222222-2222-4222-8222-000000000002/3.webp'), ('pitch-photos', '22222222-2222-4222-8222-000000000002/4.webp')$$,
  'the owner uploads photos');
select lives_ok($$insert into storage.objects (bucket_id, name) values ('pitch-photos', '22222222-2222-4222-8222-000000000002/5.webp')$$,
  'up to five');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('pitch-photos', '22222222-2222-4222-8222-000000000002/6.webp')$$,
  '42501', null, 'not a sixth');
select throws_ok($$insert into storage.objects (bucket_id, name) values ('pitch-photos', '22222222-2222-4222-8222-000000000001/1.webp')$$,
  '42501', null, 'not at a pitch they do not own');
reset role; reset request.jwt.claims;

set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000002","role":"authenticated"}';
select is(jsonb_array_length(public.get_pitch('22222222-2222-4222-8222-000000000002', 41.0, 29.0) -> 'photos'), 5,
  'every player sees the photos on the pitch page');
reset role; reset request.jwt.claims;

-- Storage blocks SQL deletes, so check the delete policy's rule itself (the upload tests cover players).
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-000000000001","role":"authenticated"}';
select ok(public.manages_pitch_path('22222222-2222-4222-8222-000000000002/1.webp'), 'an admin may remove a photo');
reset role; reset request.jwt.claims;

select * from finish();
rollback;
