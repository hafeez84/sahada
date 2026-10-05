-- Pilot kill/continue numbers for Yönetim → Metrik (BUILD_PLAN Phase 8 acceptance): over the
-- last p_days days (default 6 weeks), from our own tables only.
--   confirmation: matches that started in the window and were confirmed (or played) / all of them
--   repeat14:     players whose first checked-in match in the window is ≥ 14 days old and who
--                 checked in again within 14 days of it / all such players
--   noShow:       no-shows / (checked in + no-shows) in played matches
--   bookingTimeouts: organizers who let the booking window run out (events)
-- plus weekly signups, new matches and check-ins for the last 6 weeks.
create or replace function public.admin_metrics(p_days int default 42)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_since timestamptz := now() - make_interval(days => greatest(p_days, 1));
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return jsonb_build_object(
    'days', greatest(p_days, 1),
    'matchesEnded', (select count(*) from public.matches where starts_at between v_since and now()),
    'confirmation', (select round(avg((status in ('confirmed', 'played', 'disputed'))::int) * 100)
                       from public.matches where starts_at between v_since and now()),
    'repeat14', (
      with firsts as (
        select p.user_id, min(m.starts_at) as first_at
        from public.participants p join public.matches m on m.id = p.match_id
        where p.status = 'checked_in' and m.starts_at between v_since and now()
        group by p.user_id)
      select round(avg((exists (
               select 1 from public.participants p2 join public.matches m2 on m2.id = p2.match_id
               where p2.user_id = f.user_id and p2.status = 'checked_in'
                 and m2.starts_at > f.first_at and m2.starts_at <= f.first_at + interval '14 days'))::int) * 100)
      from firsts f where f.first_at <= now() - interval '14 days'),
    'noShow', (select round(avg((p.status = 'no_show')::int) * 100)
                 from public.participants p join public.matches m on m.id = p.match_id
                where m.status = 'played' and m.starts_at between v_since and now()
                  and p.status in ('checked_in', 'no_show')),
    'bookingTimeouts', (select count(*) from public.events where type = 'booking_timeout' and created_at >= v_since),
    'weeks', (select jsonb_agg(jsonb_build_object(
                'week', to_char(w at time zone 'Europe/Istanbul', 'DD.MM'),
                'signups', (select count(*) from public.profiles where created_at >= w and created_at < w + interval '7 days'),
                'matches', (select count(*) from public.matches where created_at >= w and created_at < w + interval '7 days'),
                'checkins', (select count(*) from public.participants p join public.matches m on m.id = p.match_id
                              where p.status = 'checked_in' and m.starts_at >= w and m.starts_at < w + interval '7 days'))
                order by w desc)
              from generate_series(date_trunc('week', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul' - interval '5 weeks',
                                   date_trunc('week', now() at time zone 'Europe/Istanbul') at time zone 'Europe/Istanbul', interval '1 week') w));
end $$;
revoke execute on function public.admin_metrics(int) from public, anon, authenticated;
grant execute on function public.admin_metrics(int) to authenticated;
