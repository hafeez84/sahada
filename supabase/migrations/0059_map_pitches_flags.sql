-- 10k (2026-10-20): Keşfet's map shows every pitch in Türkiye, and an app_config switch for the
-- "Şehrin enleri" tile on Keşfet.

-- The pitches inside the visible map area. With p_cell > 0 (degrees), pitches are grouped into a
-- grid of that size: a cell holding one pitch comes back as that pitch, a busier cell as a count
-- bubble at the cell's average position. p_cell = 0 returns pitches one by one (zoomed in).
-- ponytail: a plain lat/lng scan over ~4,500 rows; add a gist index on a point if the catalogue grows 10×.
create function public.map_pitches(
  p_min_lat float8, p_min_lng float8, p_max_lat float8, p_max_lng float8,
  p_cell float8, p_lat float8, p_lng float8
) returns table (lat float8, lng float8, n int, pitch jsonb)
language sql stable security definer set search_path = public as $$
  with cells as (
    select avg(p.lat) as lat, avg(p.lng) as lng, count(*)::int as n, min(p.id::text)::uuid as one
    from public.pitches p
    where p.status in ('approved', 'unverified')
      and p.lat between p_min_lat and p_max_lat
      and p.lng between p_min_lng and p_max_lng
    group by case when p_cell > 0 then floor(p.lat / p_cell)::text || ':' || floor(p.lng / p_cell)::text else p.id::text end
    order by n desc
    limit 400
  )
  select c.lat, c.lng, c.n, case when c.n = 1 then public.pitch_json(p, p_lat, p_lng) end
  from cells c join public.pitches p on p.id = c.one
$$;
revoke execute on function public.map_pitches(float8, float8, float8, float8, float8, float8, float8) from public, anon, authenticated;
grant execute on function public.map_pitches(float8, float8, float8, float8, float8, float8, float8) to authenticated;

-- Keşfet's "Şehrin enleri" tile: true shows it, false hides it (Supabase table editor > app_config).
insert into public.app_config(key, value) values ('explore_leaderboard', 'true')
  on conflict (key) do nothing;
