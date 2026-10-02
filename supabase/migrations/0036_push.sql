-- Push notifications (SPEC §10, BUILD_PLAN Phase 5 item 4): every notifications row is also sent
-- to the user's phones through the Expo push service, plus the time-based triggers (1 h before,
-- check-in open) and "1 seat left" for the favorites audience.

create extension if not exists pg_net with schema extensions;

-- ---------------------------------------------------------------- preferences (Ayarlar)
-- Reminders: match_soon, checkin_open. Nearby: fav_match, seat_left. Everything else about my own
-- matches and account is always pushed. The in-app list always gets the row.
alter table public.profiles
  add column push_reminders boolean not null default true,
  add column push_nearby boolean not null default true;

-- ---------------------------------------------------------------- tokens
-- The Expo push token of this install (devices row from register_device, 0030). A token belongs
-- to one account at a time: signing in with another account on the phone moves it. null clears.
create or replace function public.set_push_token(p_install_id text, p_token text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v_hash text := encode(digest(coalesce(p_install_id, ''), 'sha256'), 'hex');
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if p_token is not null and (char_length(p_token) > 200 or p_token !~ '^(Exponent|Expo)PushToken\[.+\]$') then
    raise exception 'invalid_token';
  end if;
  if p_token is not null then
    update public.devices set push_token = null where push_token = p_token and user_id <> auth.uid();
  end if;
  update public.devices set push_token = p_token, last_seen_at = now()
   where user_id = auth.uid() and device_hash = v_hash;
end $$;
revoke execute on function public.set_push_token(text, text) from public, anon, authenticated;
grant execute on function public.set_push_token(text, text) to authenticated;

-- ---------------------------------------------------------------- sender
-- One HTTP request per ≤ 100 messages, queued by pg_net and sent after commit (rolled-back work
-- never pushes). An EXPO_ACCESS_TOKEN in private.secrets is sent when present.
-- ponytail: Expo receipts (DeviceNotRegistered) aren't read; the app re-registers its token on
-- every start. Read net._http_response for errors when volume grows.
create or replace function public.push_notifications()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_headers jsonb := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json');
  v_token text := public.service_secret('EXPO_ACCESS_TOKEN');
  v_batch jsonb;
begin
  if v_token is not null then v_headers := v_headers || jsonb_build_object('Authorization', 'Bearer ' || v_token); end if;
  for v_batch in
    select jsonb_agg(m.msg) from (
      select jsonb_build_object('to', d.push_token, 'title', n.title, 'body', n.body, 'sound', 'default',
               'data', jsonb_build_object('type', n.type, 'matchId', n.data ->> 'match_id', 'id', n.id)) as msg,
             (row_number() over () - 1) / 100 as chunk
      from new_rows n
      join public.profiles pr on pr.id = n.user_id and pr.deleted_at is null
      join public.devices d on d.user_id = n.user_id and d.push_token is not null
      where (n.type not in ('match_soon', 'checkin_open') or pr.push_reminders)
        and (n.type not in ('fav_match', 'seat_left') or pr.push_nearby)) m
    group by m.chunk
  loop
    perform net.http_post(url := 'https://exp.host/--/api/v2/push/send', body := v_batch, headers := v_headers);
  end loop;
  update public.notifications set sent_at = now() where id in (select id from new_rows);
  return null;
end $$;
revoke execute on function public.push_notifications() from public, anon, authenticated;
create trigger notifications_push after insert on public.notifications
  referencing new table as new_rows for each statement execute function public.push_notifications();

-- ---------------------------------------------------------------- reminders (every 5 min)
-- Once per match each: 1 h before ("bring the cash") and when check-in opens.
create or replace function public.run_reminders(p_now timestamptz default now())
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in
    select m.id, m.seat_price_kurus from public.matches m
     where m.status = 'confirmed' and m.starts_at > p_now and m.starts_at <= p_now + interval '1 hour'
       and not exists (select 1 from public.notifications n where n.type = 'match_soon' and n.data ->> 'match_id' = m.id::text)
  loop
    perform public.notify_match(r.id, 'match_soon', 'Maçına 1 saat kaldı',
      case when r.seat_price_kurus > 0
        then format('%s ₺ nakit getirmeyi unutma.', r.seat_price_kurus / 100)  -- seat prices are whole liras
        else 'Sahada görüşürüz.' end);
  end loop;

  for r in
    select m.id from public.matches m
     where m.status = 'confirmed' and m.starts_at > p_now
       and m.starts_at <= p_now + make_interval(mins => public.cfg_int('checkin_open_minutes_before'))
       and not exists (select 1 from public.notifications n where n.type = 'checkin_open' and n.data ->> 'match_id' = m.id::text)
  loop
    perform public.notify_match(r.id, 'checkin_open', 'Check-in açıldı', 'Sahaya varınca kodu okut ya da konumla gir.');
  end loop;
end $$;
revoke execute on function public.run_reminders(timestamptz) from public, anon, authenticated;
select cron.schedule('sahada-reminders', '*/5 * * * *', $$ select public.run_reminders(); $$);

-- ---------------------------------------------------------------- 1 seat left
-- When a match gets down to one free seat: the favorites audience of notify_favorites (0026),
-- minus people already in it. Once per match.
create or replace function public.notify_seat_left()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_m public.matches;
begin
  select * into v_m from public.matches where id = new.match_id;
  if v_m.status not in ('open', 'booking', 'confirmed') or v_m.starts_at <= now()
     or v_m.capacity - public.seats_taken(v_m.id) <> 1
     or exists (select 1 from public.notifications n where n.type = 'seat_left' and n.data ->> 'match_id' = v_m.id::text) then
    return null;
  end if;
  insert into public.notifications (user_id, type, title, body, data)
  select u.user_id, 'seat_left', format('%s''da 1 yer kaldı', pt.name),
    format('%s · Kapmak için acele et.', to_char(v_m.starts_at at time zone 'Europe/Istanbul', 'DD.MM HH24:MI')),
    jsonb_build_object('match_id', v_m.id)
  from (select user_id from public.favorite_pitches where pitch_id = v_m.pitch_id
        union
        select fc.user_id from public.favorite_crews fc join public.crews c on c.id = fc.crew_id
        where c.owner_id = v_m.organizer_id) u
  join public.profiles pr on pr.id = u.user_id and pr.deleted_at is null
  join public.pitches pt on pt.id = v_m.pitch_id
  where u.user_id <> v_m.organizer_id
    and (not v_m.women_only or pr.gender = 'female')
    and not exists (select 1 from public.participants p
      where p.match_id = v_m.id and p.user_id = u.user_id and p.status in ('held', 'reserved', 'checked_in'))
    and not exists (select 1 from public.blocks b
      where (b.blocker_id = u.user_id and b.blocked_id = v_m.organizer_id)
         or (b.blocker_id = v_m.organizer_id and b.blocked_id = u.user_id));
  return null;
end $$;
revoke execute on function public.notify_seat_left() from public, anon, authenticated;
create trigger participants_seat_left after insert or update of status on public.participants
  for each row when (new.status in ('held', 'reserved')) execute function public.notify_seat_left();
