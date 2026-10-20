-- Simpler match day (2026-10-20). No QR code any more: a player is checked in by location (the app does it
-- by itself when opened near the pitch inside the window) or by the organizer ("Geldi"). Pushes 1 h and
-- 10 min before kick-off. The organizer can also take a player out of the squad before kick-off; that
-- player can't rejoin the match. Participants carry their show-up rate and fair play for the organizer.

-- ---------------------------------------------------------------- check-in by location only
drop function public.check_in(uuid, text, float8, float8);
drop function public.check_in_at(uuid, uuid, text, float8, float8, timestamptz);
drop function public.get_checkin_code(uuid);
drop function public.checkin_code_for(uuid, bigint);

-- 'ok' (also when already checked in) | 'too_far' | 'no_location'; window and seat errors raise.
create function public.check_in_at(p_user uuid, p_match_id uuid, p_lat float8, p_lng float8, p_now timestamptz)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_m public.matches;
  v_pitch public.pitches;
  v_dist int;
begin
  select * into v_m from public.matches where id = p_match_id;
  if v_m.id is null or v_m.status <> 'confirmed' then raise exception 'not_confirmed'; end if;
  if p_now < v_m.starts_at - make_interval(mins => public.cfg_int('checkin_open_minutes_before'))
     or p_now > v_m.starts_at + make_interval(mins => public.cfg_int('checkin_close_minutes_after')) then
    raise exception 'checkin_closed';
  end if;
  if exists (select 1 from public.participants where match_id = p_match_id and user_id = p_user and status = 'checked_in') then
    return 'ok';
  end if;
  if p_lat is null or p_lng is null then return 'no_location'; end if;
  select * into v_pitch from public.pitches where id = v_m.pitch_id;
  v_dist := public.haversine_m(p_lat, p_lng, v_pitch.lat, v_pitch.lng);
  if v_dist > public.cfg_int('checkin_radius_m') then
    perform public.log_event(p_user, 'checkin_reject', p_match_id, jsonb_build_object('distance_m', v_dist));
    return 'too_far';
  end if;
  update public.participants set status = 'checked_in', checked_in_at = p_now, checkin_method = 'gps', checkin_distance_m = v_dist
  where match_id = p_match_id and user_id = p_user and status = 'reserved';
  if not found then raise exception 'no_reserved_seat'; end if;
  perform public.log_event(p_user, 'checkin_ok', p_match_id, jsonb_build_object('method', 'gps'));
  return 'ok';
end $$;
revoke execute on function public.check_in_at(uuid, uuid, float8, float8, timestamptz) from public, anon, authenticated;

create function public.check_in(p_match_id uuid, p_lat float8, p_lng float8)
returns text language sql security definer set search_path = public as $$
  select public.check_in_at(auth.uid(), p_match_id, p_lat, p_lng, now())
$$;
revoke execute on function public.check_in(uuid, float8, float8) from public, anon, authenticated;
grant execute on function public.check_in(uuid, float8, float8) to authenticated;

-- The organizer marks a player as arrived ("Geldi"), or takes back their own mark, from the check-in
-- window opening until the match ends. Location check-ins can't be taken back.
create function public.organizer_mark_arrival(p_participant_id uuid, p_arrived boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_p public.participants; v_m public.matches;
begin
  select * into v_p from public.participants where id = p_participant_id;
  select * into v_m from public.matches where id = v_p.match_id;
  if v_m.id is null or v_m.organizer_id <> auth.uid() then raise exception 'not_organizer'; end if;
  if v_m.status <> 'confirmed' then raise exception 'not_confirmed'; end if;
  if now() < v_m.starts_at - make_interval(mins => public.cfg_int('checkin_open_minutes_before')) or now() > v_m.ends_at then
    raise exception 'checkin_closed';
  end if;
  if p_arrived then
    update public.participants set status = 'checked_in', checked_in_at = now(), checkin_method = 'organizer', checkin_distance_m = null
    where id = p_participant_id and status = 'reserved';
    if not found then raise exception 'no_reserved_seat'; end if;
    perform public.log_event(v_p.user_id, 'checkin_ok', v_m.id, jsonb_build_object('method', 'organizer', 'by', auth.uid()));
  else
    update public.participants set status = 'reserved', checked_in_at = null, checkin_method = null
    where id = p_participant_id and status = 'checked_in' and checkin_method = 'organizer';
    if not found then raise exception 'not_organizer_mark'; end if;
  end if;
end $$;
revoke execute on function public.organizer_mark_arrival(uuid, boolean) from public, anon, authenticated;
grant execute on function public.organizer_mark_arrival(uuid, boolean) to authenticated;

-- ---------------------------------------------------------------- organizer takes a player out
-- Before kick-off only; the player is told, can't rejoin this match, and the bench moves up
-- (participants_promote_bench). No refund step: seats carry no online fee at launch.
-- ponytail: if the per-seat fee returns (10d), refund the removed player's payment here.
create function public.organizer_remove_participant(p_participant_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_p public.participants; v_m public.matches; v_pitch text;
begin
  select * into v_p from public.participants where id = p_participant_id;
  select * into v_m from public.matches where id = v_p.match_id for update;
  if v_m.id is null or v_m.organizer_id <> auth.uid() then raise exception 'not_organizer'; end if;
  if v_m.status not in ('open', 'booking', 'confirmed') or now() >= v_m.starts_at then raise exception 'not_removable'; end if;
  if v_p.is_organizer or v_p.status not in ('held', 'reserved') then raise exception 'not_removable'; end if;
  update public.participants set status = 'removed', cancelled_at = now() where id = p_participant_id;
  select name into v_pitch from public.pitches where id = v_m.pitch_id;
  perform public.notify(v_p.user_id, 'removed_from_match', 'Kadroda yer alamadın',
    format('%s · %s · Organizatör kadroyu değiştirdi. Yakınındaki başka bir maça katılabilirsin.', v_pitch,
      to_char(v_m.starts_at at time zone 'Europe/Istanbul', 'DD.MM HH24:MI')),
    jsonb_build_object('match_id', v_m.id));
  perform public.log_event(auth.uid(), 'organizer_remove', v_m.id, jsonb_build_object('user_id', v_p.user_id));
end $$;
revoke execute on function public.organizer_remove_participant(uuid) from public, anon, authenticated;
grant execute on function public.organizer_remove_participant(uuid) to authenticated;

-- reserve_seat (0046) + a player the organizer took out can't rejoin that match.
create or replace function public.reserve_seat(p_match_id uuid, p_team smallint default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_prof public.profiles;
  v_m public.matches;
  v_part uuid;
  v_bench boolean;
begin
  select * into v_prof from public.profiles where id = v_user;
  if v_prof.id is null or v_prof.deleted_at is not null then raise exception 'profile_required'; end if;
  if v_prof.is_on_hold or v_prof.is_banned then raise exception 'account_on_hold'; end if;

  -- lock the match row so concurrent reservations cannot oversell
  select * into v_m from public.matches where id = p_match_id for update;
  if v_m.id is null then raise exception 'match_not_found'; end if;
  if exists (select 1 from public.participants where match_id = p_match_id and user_id = v_user and status = 'removed') then
    raise exception 'removed_by_organizer';
  end if;
  if v_m.status not in ('open','booking','confirmed') then raise exception 'match_not_joinable'; end if;
  if now() > v_m.join_deadline then raise exception 'join_deadline_passed'; end if;
  if v_m.women_only and v_prof.gender <> 'female' then raise exception 'women_only'; end if;
  if v_m.priority_until is not null and now() < v_m.priority_until and not exists (
      select 1 from public.participants p where p.match_id = v_m.repeat_of and p.user_id = v_user
        and p.status in ('reserved','checked_in')) then
    raise exception 'priority_window';
  end if;
  if exists (select 1 from public.blocks b where (b.blocker_id = v_user and b.blocked_id = v_m.organizer_id)
                                              or (b.blocker_id = v_m.organizer_id and b.blocked_id = v_user)) then
    raise exception 'blocked';
  end if;
  if exists (select 1 from public.participants where match_id = p_match_id and user_id = v_user
             and status in ('held','reserved','checked_in')) then
    raise exception 'already_joined';
  end if;
  -- A full field sends the player to the bench (no side) while bench seats are left.
  v_bench := public.seats_taken(p_match_id) >= v_m.capacity;
  if v_bench then
    if public.bench_taken(p_match_id) >= v_m.bench_slots then raise exception 'match_full'; end if;
    p_team := null;
  elsif p_team is not null and (p_team not in (1, 2) or not public.team_has_room(v_m, p_team)) then
    raise exception 'team_full';
  end if;

  insert into public.participants(match_id, user_id, status, team, bench)
    values (p_match_id, v_user, 'reserved', p_team, v_bench)
    returning id into v_part;

  perform public.log_event(v_user, 'reserve', p_match_id);
  perform public.run_lifecycle_for_match(p_match_id);
  return v_part;
end $$;

-- ---------------------------------------------------------------- reminders: 1 h and 10 min
-- 0036's run_reminders; the second push moves from "check-in open" (30 min) to 10 min before and now says
-- that opening the app at the pitch is all it takes. Same type, so the "Maç hatırlatmaları" switch still
-- covers it. Runs every minute so the 10-minute push lands on time.
insert into public.app_config (key, value) values ('checkin_push_minutes_before', '10')
  on conflict (key) do update set value = excluded.value;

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
       and m.starts_at <= p_now + make_interval(mins => public.cfg_int('checkin_push_minutes_before'))
       and not exists (select 1 from public.notifications n where n.type = 'checkin_open' and n.data ->> 'match_id' = m.id::text)
  loop
    perform public.notify_match(r.id, 'checkin_open', 'Maçına 10 dakika kaldı', 'Sahadaysan uygulamayı aç, girişin otomatik yapılsın.');
  end loop;
end $$;
revoke execute on function public.run_reminders(timestamptz) from public, anon, authenticated;
select cron.schedule('sahada-reminders', '* * * * *', $$ select public.run_reminders(); $$);

-- ---------------------------------------------------------------- show-up rate and fair play on the roster
-- match_json (0047) + person.reliabilityPct and person.fairPlayAvg (null until there is enough data), so the
-- organizer can see who tends to skip matches before taking someone out.
create or replace function public.match_json(p_match public.matches, p_lat float8, p_lng float8)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p_match.id,
    'shareCode', p_match.share_code,
    'pitch', (
      select jsonb_build_object(
        'id', pt.id, 'name', pt.name, 'city', pt.city, 'district', pt.district,
        'indoor', pt.indoor, 'isPartner', pt.is_partner, 'pitchCount', pt.pitch_count,
        'distanceKm', round((public.haversine_m(p_lat, p_lng, pt.lat, pt.lng) / 1000.0)::numeric, 1),
        'phone', pt.phone, 'lat', pt.lat, 'lng', pt.lng,
        'verified', pt.status = 'approved' or pt.verified_at is not null,
        'phoneVerified', pt.phone_verified_at is not null or pt.phone_source = 'owner',
        'ratingAvg', pt.rating_avg, 'ratingCount', pt.rating_count,
        'isPublic', pt.is_public, 'address', pt.address
      )
      from public.pitches pt where pt.id = p_match.pitch_id
    ),
    'organizer', (
      select jsonb_build_object(
        'id', o.id, 'firstName', o.first_name, 'lastName', o.last_name, 'verified', o.trust <> 'new',
        'hostedCount', (select count(*)::int from public.matches where organizer_id = o.id and status = 'played'),
        'attendancePct', coalesce(round(o.reliability * 100)::int, 0),
        'trusted', o.trust = 'trusted_organizer'
      )
      from public.profiles o where o.id = p_match.organizer_id
    ),
    'startsAt', p_match.starts_at, 'endsAt', p_match.ends_at, 'format', p_match.format,
    'capacity', p_match.capacity, 'minPlayers', p_match.min_players,
    'pitchPriceKurus', p_match.pitch_price_kurus, 'seatPriceKurus', p_match.seat_price_kurus,
    'serviceFeeKurus', p_match.service_fee_kurus,
    'joinDeadline', p_match.join_deadline, 'bookingDeadline', p_match.booking_deadline,
    'womenOnly', p_match.women_only, 'status', p_match.status,
    'ownerHosted', p_match.owner_hosted, 'fieldLabel', p_match.field_label,
    'isPrivate', p_match.is_private, 'note', p_match.note, 'benchSlots', p_match.bench_slots,
    'rescheduledAt', p_match.rescheduled_at, 'previousStartsAt', p_match.previous_starts_at,
    'canLeaveFree', exists (select 1 from public.participants me
      where me.match_id = p_match.id and me.user_id = auth.uid() and me.status in ('held', 'reserved')
        and public.free_leave_after_reschedule(p_match, me)),
    'participants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', part.id,
        'person', jsonb_build_object('id', pr.id, 'firstName', pr.first_name, 'lastName', pr.last_name, 'verified', pr.trust <> 'new',
          'age', extract(year from now())::int - pr.birth_year, 'positions', pr.positions, 'avatar', pr.avatar,
          'reliabilityPct', round(pr.reliability * 100)::int, 'fairPlayAvg', pr.fair_play_avg),
        'status', part.status, 'isOrganizer', part.is_organizer, 'cashCollected', part.cash_collected,
        'team', part.team, 'bench', part.bench, 'checkinMethod', part.checkin_method
      ) order by part.is_organizer desc, part.created_at, part.id)
      from public.participants part join public.profiles pr on pr.id = part.user_id
      where part.match_id = p_match.id and part.status in ('held', 'reserved', 'checked_in', 'no_show')
    ), '[]'::jsonb)
  )
$$;
