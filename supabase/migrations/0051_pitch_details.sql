-- Phase 10h (decided 2026-10-18): richer pitch details, like Altıpas / varsistemi.com.
-- 1. "Tesis özellikleri": a fixed set of facility keys per pitch, set by verified owners and admins.
--    ponytail: keys only (no notes, prices or opening hours); add fields when owners ask for them.
-- 2. Pitch photos: up to 5 per pitch in a public bucket, uploaded by verified owners and admins.
-- 3. pitch_json + amenities (list cards), get_pitch + photos (the pitch page).

alter table public.pitches add column amenities text[] not null default '{}'
  check (amenities <@ array['shower', 'locker', 'parking', 'cafe', 'boots', 'wifi', 'camera']);

-- pitch_json (0045) + amenities.
create or replace function public.pitch_json(p public.pitches, p_lat float8, p_lng float8)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'name', p.name, 'city', p.city, 'district', p.district, 'address', p.address,
    'indoor', p.indoor, 'isPartner', p.is_partner, 'isPublic', p.is_public, 'pitchCount', p.pitch_count,
    'phone', p.phone, 'phoneVerified', p.phone_verified_at is not null or p.phone_source = 'owner',
    'lat', p.lat, 'lng', p.lng,
    'distanceKm', round((public.haversine_m(p_lat, p_lng, p.lat, p.lng) / 1000.0)::numeric, 1),
    'verified', p.status = 'approved' or p.verified_at is not null,
    'pending', p.status = 'pending',
    'ratingAvg', p.rating_avg, 'ratingCount', p.rating_count,
    'fieldLabels', to_jsonb(p.field_labels),
    'iOwn', exists (select 1 from public.pitch_owners o where o.pitch_id = p.id and o.user_id = auth.uid() and o.status = 'verified'),
    'liveUrl', p.live_url,
    'amenities', to_jsonb(p.amenities),
    'claimPending', exists (select 1 from public.pitch_owners o where o.pitch_id = p.id and o.user_id = auth.uid() and o.status = 'pending')
  )
$$;

-- A verified owner of the pitch, or an admin.
create or replace function public.manages_pitch(p_pitch_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.is_admin() or exists (
    select 1 from public.pitch_owners where pitch_id = p_pitch_id and user_id = auth.uid() and status = 'verified')
$$;
revoke execute on function public.manages_pitch(uuid) from public, anon;
grant execute on function public.manages_pitch(uuid) to authenticated;

-- Unknown keys fail the column check (23514); duplicates are dropped.
create or replace function public.set_pitch_amenities(p_pitch_id uuid, p_amenities text[])
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.manages_pitch(p_pitch_id) then raise exception 'not_owner'; end if;
  update public.pitches
     set amenities = (select coalesce(array_agg(distinct a order by a), '{}') from unnest(p_amenities) a), updated_at = now()
   where id = p_pitch_id;
end $$;
revoke execute on function public.set_pitch_amenities(uuid, text[]) from public, anon, authenticated;
grant execute on function public.set_pitch_amenities(uuid, text[]) to authenticated;

-- ---------------------------------------------------------------- photos
-- Path: <pitch id>/<file>. Public bucket (pitches are public); nobody lists it: get_pitch names the files.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pitch-photos', 'pitch-photos', true, 10485760, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

-- I manage the pitch named by the path's first folder.
create or replace function public.manages_pitch_path(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select (storage.foldername(p_name))[1] ~ '^[0-9a-f-]{36}$'
     and public.manages_pitch(((storage.foldername(p_name))[1])::uuid)
$$;
revoke execute on function public.manages_pitch_path(text) from public, anon;
grant execute on function public.manages_pitch_path(text) to authenticated;

-- ...and it has fewer than 5 photos yet.
create or replace function public.pitch_photo_slot(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.manages_pitch_path(p_name)
     and (select count(*) from storage.objects o
           where o.bucket_id = 'pitch-photos' and o.name like (storage.foldername(p_name))[1] || '/%') < 5
$$;
revoke execute on function public.pitch_photo_slot(text) from public, anon;
grant execute on function public.pitch_photo_slot(text) to authenticated;

create policy pitch_photos_own on storage.objects for select to authenticated
  using (bucket_id = 'pitch-photos' and public.manages_pitch_path(name));
create policy pitch_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'pitch-photos' and public.pitch_photo_slot(name));
create policy pitch_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'pitch-photos' and public.manages_pitch_path(name));

-- get_pitch (0031) + photos, oldest first (names start with the upload time).
create or replace function public.get_pitch(p_id uuid, p_lat float8, p_lng float8)
returns jsonb language sql stable security definer set search_path = public as $$
  select public.pitch_json(p, p_lat, p_lng) || jsonb_build_object('lastMatch', (
    select jsonb_build_object('format', m.format, 'pitchPriceKurus', m.pitch_price_kurus)
    from public.matches m
    where m.pitch_id = p.id and m.status <> 'cancelled'
    order by m.starts_at desc
    limit 1),
    'photos', (select coalesce(jsonb_agg(o.name order by o.name), '[]') from storage.objects o
               where o.bucket_id = 'pitch-photos' and o.name like p.id::text || '/%'))
  from public.pitches p
  where p.id = p_id and p.status in ('approved', 'unverified')
$$;
