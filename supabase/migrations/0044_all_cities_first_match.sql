-- The map shows public matches in every city; the Explore list stays on the caller's own city.
-- Same body as 0039 plus p_all_cities. The old signature is dropped so PostgREST never has two
-- candidates for a call that leaves the new argument out.
-- ponytail: every upcoming public match in one query; bound it by the visible map region when volume grows.

drop function if exists public.list_matches(float8, float8, timestamptz, timestamptz, match_format_t, numeric, level_t, boolean, boolean, boolean);

create or replace function public.list_matches(
  p_lat float8, p_lng float8,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_format match_format_t default null,
  p_max_distance_km numeric default null,
  p_level level_t default null,
  p_women_only boolean default false,
  p_near_threshold boolean default false,
  p_partner_only boolean default false,
  p_all_cities boolean default false
) returns setof jsonb
language sql stable security definer set search_path = public as $$
  select public.match_json(m, p_lat, p_lng)
  from public.matches m
  join public.pitches pt on pt.id = m.pitch_id
  join public.profiles caller on caller.id = auth.uid()
  where m.status in ('open', 'booking', 'confirmed')
    and m.starts_at > now()
    and not m.is_private
    and (p_from is null or m.starts_at >= p_from)
    and (p_to is null or m.starts_at <= p_to)
    and (p_format is null or m.format = p_format)
    and (p_max_distance_km is null or public.haversine_m(p_lat, p_lng, pt.lat, pt.lng) <= p_max_distance_km * 1000)
    and (p_level is null or m.level is null or m.level = p_level)
    and (not p_women_only or m.women_only)
    and (not p_partner_only or pt.is_partner)
    and (not p_near_threshold or (m.min_players - public.seats_confirmed(m.id)) <= 1)
    and (p_all_cities or pt.city = caller.city)
    and (not m.women_only or caller.gender = 'female')
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = m.organizer_id)
         or (b.blocker_id = m.organizer_id and b.blocked_id = auth.uid())
    )
  order by public.haversine_m(p_lat, p_lng, pt.lat, pt.lng) asc
$$;

revoke execute on function public.list_matches(float8, float8, timestamptz, timestamptz, match_format_t, numeric, level_t, boolean, boolean, boolean, boolean) from public, anon, authenticated;
grant execute on function public.list_matches(float8, float8, timestamptz, timestamptz, match_format_t, numeric, level_t, boolean, boolean, boolean, boolean) to authenticated;

-- Explore's empty-city card promises a surprise gift to the first organizer in a city, so it shows
-- that line only while no match (any status, private ones too) has ever been created there.
create or replace function public.my_city_has_matches()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.matches m
    join public.pitches pt on pt.id = m.pitch_id
    join public.profiles caller on caller.id = auth.uid()
    where pt.city = caller.city
  )
$$;

revoke execute on function public.my_city_has_matches() from public, anon, authenticated;
grant execute on function public.my_city_has_matches() to authenticated;
