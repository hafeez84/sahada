-- Sahada 0007_my_matches.sql
-- Phase 5 part A: MyMatches screen. Reuses match_json() (0004_matches.sql) exactly like
-- list_matches/get_match — matches the caller organizes or has a seat in.

create or replace function public.my_matches(p_lat float8, p_lng float8, p_upcoming boolean)
returns setof jsonb
language sql stable security definer set search_path = public as $$
  select public.match_json(m, p_lat, p_lng)
  from public.matches m
  where (
    m.organizer_id = auth.uid()
    or exists (
      select 1 from public.participants p
      where p.match_id = m.id and p.user_id = auth.uid() and p.status in ('reserved', 'checked_in')
    )
  )
  and (
    case when p_upcoming
      then m.status in ('open', 'booking', 'confirmed')
      else m.status in ('played', 'cancelled', 'disputed')
    end
  )
  order by case when p_upcoming then m.starts_at end asc,
           case when not p_upcoming then m.starts_at end desc
$$;

revoke execute on function public.my_matches(float8, float8, boolean) from public, anon, authenticated;
grant execute on function public.my_matches(float8, float8, boolean) to authenticated;
