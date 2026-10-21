-- 10l (2026-10-21): owner pushes. 09:00 Istanbul: today's matches at the pitch, so an hour sold by
-- phone too is caught early. Monday 10:00: partner pitches with no posted hours for the coming week.

create or replace function public.run_owner_today()
returns void language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_day_start timestamptz := ((now() at time zone 'Europe/Istanbul')::date::timestamp) at time zone 'Europe/Istanbul';
begin
  for r in
    select m.pitch_id, count(*) as n,
           string_agg(coalesce(m.field_label || ' ', '') || to_char(m.starts_at at time zone 'Europe/Istanbul', 'HH24:MI'), ', ' order by m.starts_at) as hours
    from public.matches m
    where m.starts_at >= v_day_start and m.starts_at < v_day_start + interval '1 day'
      and m.status in ('open', 'booking', 'confirmed')
      and exists (select 1 from public.pitch_owners o where o.pitch_id = m.pitch_id and o.status = 'verified')
    group by m.pitch_id
  loop
    perform public.notify_pitch_owners(r.pitch_id, 'owner_today', format('Bugün Sahada''dan %s maç', r.n), r.hours);
  end loop;
end $$;
revoke execute on function public.run_owner_today() from public, anon, authenticated;

create or replace function public.run_owner_week_reminder()
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in
    select p.id from public.pitches p
    where p.is_partner
      and exists (select 1 from public.pitch_owners o where o.pitch_id = p.id and o.status = 'verified')
      and not exists (select 1 from public.pitch_slots s where s.pitch_id = p.id and s.starts_at > now() and s.starts_at < now() + interval '7 days')
  loop
    perform public.notify_pitch_owners(r.id, 'owner_post_hours', 'Bu haftanın boş saatlerini aç',
      'Boş saatlerini Sahada''ya aç, oyuncular doğrudan rezervasyon yapsın.');
  end loop;
end $$;
revoke execute on function public.run_owner_week_reminder() from public, anon, authenticated;

select cron.schedule('sahada-owner-today', '0 6 * * *', $$ select public.run_owner_today(); $$);           -- 09:00 Istanbul
select cron.schedule('sahada-owner-week', '0 7 * * 1', $$ select public.run_owner_week_reminder(); $$);   -- Monday 10:00 Istanbul
