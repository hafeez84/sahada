-- Phase 9C: pitch search for the picker (replaces loading every pitch into the app).
-- Scoped to the caller's city like list_matches; nearest first, or best name match when searching.
create or replace function public.pitch_json(p public.pitches, p_lat float8, p_lng float8)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'name', p.name, 'city', p.city, 'district', p.district, 'address', p.address,
    'indoor', p.indoor, 'isPartner', p.is_partner, 'pitchCount', p.pitch_count,
    'phone', p.phone, 'phoneVerified', p.phone_verified_at is not null or p.phone_source = 'owner',
    'lat', p.lat, 'lng', p.lng,
    'distanceKm', round((public.haversine_m(p_lat, p_lng, p.lat, p.lng) / 1000.0)::numeric, 1),
    'verified', p.status = 'approved' or p.verified_at is not null,
    'pending', p.status = 'pending',
    'ratingAvg', p.rating_avg, 'ratingCount', p.rating_count,
    'fieldLabels', to_jsonb(p.field_labels)
  )
$$;
revoke execute on function public.pitch_json(public.pitches, float8, float8) from public, anon, authenticated;

create or replace function public.search_pitches(
  p_lat float8, p_lng float8,
  p_q text default null,
  p_partner_only boolean default false,
  p_indoor_only boolean default false,
  p_limit int default 50
) returns setof jsonb
language sql stable security definer set search_path = public, extensions as $$
  select public.pitch_json(p, p_lat, p_lng)
  from public.pitches p
  join public.profiles caller on caller.id = auth.uid()
  where (p.status in ('approved', 'unverified') or (p.status = 'pending' and p.created_by = auth.uid()))
    and p.city = caller.city
    and (not p_partner_only or p.is_partner)
    and (not p_indoor_only or p.indoor)
    and (coalesce(trim(p_q), '') = ''
         or lower(p.name) like '%' || lower(trim(p_q)) || '%'
         or lower(coalesce(p.district, '')) like '%' || lower(trim(p_q)) || '%'
         or similarity(lower(p.name), lower(trim(p_q))) > 0.25)
  order by
    case when coalesce(trim(p_q), '') = '' then 0 else -similarity(lower(p.name), lower(trim(p_q))) end,
    public.haversine_m(p_lat, p_lng, p.lat, p.lng)
  limit least(greatest(p_limit, 1), 200)
$$;
revoke execute on function public.search_pitches(float8, float8, text, boolean, boolean, int) from public, anon, authenticated;
grant execute on function public.search_pitches(float8, float8, text, boolean, boolean, int) to authenticated;

-- One pitch by id (selected pitch on the create screen may be outside the nearest page).
create or replace function public.get_pitch(p_id uuid, p_lat float8, p_lng float8)
returns jsonb language sql stable security definer set search_path = public as $$
  select public.pitch_json(p, p_lat, p_lng) from public.pitches p
  where p.id = p_id and (p.status in ('approved', 'unverified') or p.created_by = auth.uid())
$$;
revoke execute on function public.get_pitch(uuid, float8, float8) from public, anon, authenticated;
grant execute on function public.get_pitch(uuid, float8, float8) to authenticated;
