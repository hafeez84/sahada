-- Maç kur's pitch picker follows where I am now (10i, 2026-10-19). With p_near_km the list is every pitch
-- within that radius of p_lat/p_lng, whatever its city; a typed search also still finds pitches in my
-- profile city. Without it (no location), the profile city as in 0031. Old signature dropped so
-- PostgREST never has two candidates.
drop function public.search_pitches(float8, float8, text, boolean, boolean, int);
create function public.search_pitches(
  p_lat float8, p_lng float8,
  p_q text default null,
  p_partner_only boolean default false,
  p_indoor_only boolean default false,
  p_limit int default 50,
  p_near_km numeric default null
) returns setof jsonb
language sql stable security definer set search_path = public, extensions as $$
  select public.pitch_json(p, p_lat, p_lng)
  from public.pitches p
  join public.profiles caller on caller.id = auth.uid()
  where p.status in ('approved', 'unverified')
    and ((p.city = caller.city and (p_near_km is null or coalesce(trim(p_q), '') <> ''))
         or (p_near_km is not null and public.haversine_m(p_lat, p_lng, p.lat, p.lng) <= p_near_km * 1000))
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
revoke execute on function public.search_pitches(float8, float8, text, boolean, boolean, int, numeric) from public, anon, authenticated;
grant execute on function public.search_pitches(float8, float8, text, boolean, boolean, int, numeric) to authenticated;
