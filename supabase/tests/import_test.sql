-- import_pitch_batch (0017_import_pitch_batch.sql). Run with: supabase test db
begin;
select plan(7);

select is(
  public.import_pitch_batch('[{"source":"overture","source_ref":"ov-a","name":"Final Halı Saha","city":"Malatya","lat":38.353,"lng":38.2909,"phone":"+904223361550","confidence":0.9,"indoor":false}]'),
  '{"inserted": 1, "updated": 0, "skipped": 0}'::jsonb, 'a new pitch is inserted'
);
select is((select status from public.pitches where source_ref = 'ov-a'), 'unverified', 'imported pitches are unverified (usable, labelled)');

select is(
  public.import_pitch_batch('[{"source":"overture","source_ref":"ov-a","name":"Final Halı Saha 2","city":"Malatya","lat":38.353,"lng":38.2909,"phone":null,"confidence":0.95}]'),
  '{"inserted": 0, "updated": 1, "skipped": 0}'::jsonb, 're-importing updates the same row'
);

update public.pitches set phone = '+905550000000', phone_source = 'owner' where source_ref = 'ov-a';
select public.import_pitch_batch('[{"source":"overture","source_ref":"ov-a","name":"Final Halı Saha","city":"Malatya","lat":38.353,"lng":38.2909,"phone":"+904223361550","confidence":0.9}]');
select is((select phone from public.pitches where source_ref = 'ov-a'), '+905550000000', 'an owner-confirmed phone is never overwritten');

update public.pitches set verified_at = now() where source_ref = 'ov-a';
select is(
  public.import_pitch_batch('[{"source":"overture","source_ref":"ov-a","name":"Başka İsim","city":"Malatya","lat":38.353,"lng":38.2909,"confidence":0.9}]'),
  '{"inserted": 0, "updated": 0, "skipped": 1}'::jsonb, 'verified pitches are left alone'
);

-- Seeded hand-added pitch: Kuzey Park Halı Saha at 38.3621, 38.3012.
select is(
  public.import_pitch_batch('[{"source":"overture","source_ref":"ov-b","name":"Kuzey Park Halısaha","city":"Malatya","lat":38.3622,"lng":38.3013,"confidence":0.7}]'),
  '{"inserted": 0, "updated": 0, "skipped": 1}'::jsonb, 'a near-duplicate of a hand-added pitch is skipped'
);

select ok(not has_function_privilege('authenticated', 'public.import_pitch_batch(jsonb)', 'execute'), 'app users cannot import');

select * from finish();
rollback;
