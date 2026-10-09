-- Player age (birth year, 16+), two teams per match (players pick a side), private matches,
-- organizer's note and a chosen duration (60/90/120). Create/Join redesign, 2026-10-09.

-- ---------------------------------------------------------------- age
alter table public.profiles add column birth_year smallint;

-- Required when a profile is created or its birth year is set; rows from before this migration keep
-- null until their owner fills it in (the app asks once). CHECK can't use now(), hence a trigger.
create or replace function public.check_birth_year()
returns trigger language plpgsql set search_path = public as $$
begin
  if (tg_op = 'INSERT' or new.birth_year is distinct from old.birth_year)
     and (new.birth_year is null
          or extract(year from now())::int - new.birth_year not between 16 and 99) then
    raise exception 'invalid_birth_year';
  end if;
  return new;
end $$;
create trigger profiles_birth_year before insert or update of birth_year on public.profiles
  for each row execute function public.check_birth_year();

-- ---------------------------------------------------------------- teams
alter table public.participants add column team smallint check (team in (1, 2));

-- Every new seat lands on a side: the one asked for, else the side with fewer active players (1 on a tie).
create or replace function public.assign_team()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.team is null then
    select case when count(*) filter (where team = 2) < count(*) filter (where team = 1) then 2 else 1 end
      into new.team
    from public.participants
    where match_id = new.match_id and status in ('held', 'reserved', 'checked_in');
  end if;
  return new;
end $$;
revoke execute on function public.assign_team() from public, anon, authenticated;
create trigger participants_assign_team before insert on public.participants
  for each row execute function public.assign_team();

-- Seats already taken: alternate by join order so existing matches show two sides.
update public.participants p set team = x.t
from (select id, case when row_number() over (partition by match_id order by is_organizer desc, created_at, id) % 2 = 1
                      then 1 else 2 end as t
      from public.participants) x
where x.id = p.id;

create or replace function public.team_has_room(p_match public.matches, p_team smallint, p_except uuid default null)
returns boolean language sql stable security definer set search_path = public as $$
  select count(*) < p_match.capacity / 2 from public.participants
  where match_id = p_match.id and team = p_team and status in ('held', 'reserved', 'checked_in')
    and (p_except is null or id <> p_except)
$$;
revoke execute on function public.team_has_room(public.matches, smallint, uuid) from public, anon, authenticated;

-- reserve_seat (0006) + an optional side.
drop function public.reserve_seat(uuid);
create function public.reserve_seat(p_match_id uuid, p_team smallint default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_prof public.profiles;
  v_m public.matches;
  v_part uuid;
begin
  select * into v_prof from public.profiles where id = v_user;
  if v_prof.id is null or v_prof.deleted_at is not null then raise exception 'profile_required'; end if;
  if v_prof.is_on_hold or v_prof.is_banned then raise exception 'account_on_hold'; end if;

  -- lock the match row so concurrent reservations cannot oversell
  select * into v_m from public.matches where id = p_match_id for update;
  if v_m.id is null then raise exception 'match_not_found'; end if;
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
  if public.seats_taken(p_match_id) >= v_m.capacity then raise exception 'match_full'; end if;
  if p_team is not null and (p_team not in (1, 2) or not public.team_has_room(v_m, p_team)) then
    raise exception 'team_full';
  end if;

  insert into public.participants(match_id, user_id, status, team)
    values (p_match_id, v_user, 'reserved', p_team)
    returning id into v_part;

  perform public.log_event(v_user, 'reserve', p_match_id);
  perform public.run_lifecycle_for_match(p_match_id);
  return v_part;
end $$;
revoke execute on function public.reserve_seat(uuid, smallint) from public, anon, authenticated;
grant execute on function public.reserve_seat(uuid, smallint) to authenticated;

-- A player switches their own side; the organizer can move anyone. Only while the match is upcoming.
create or replace function public.set_team(p_participant_id uuid, p_team smallint)
returns void language plpgsql security definer set search_path = public as $$
declare v_p public.participants; v_m public.matches;
begin
  select * into v_p from public.participants where id = p_participant_id;
  if v_p.id is null or v_p.status not in ('held', 'reserved', 'checked_in') then raise exception 'not_found'; end if;
  select * into v_m from public.matches where id = v_p.match_id for update;
  if v_p.user_id <> auth.uid() and v_m.organizer_id <> auth.uid() then raise exception 'not_allowed'; end if;
  if v_m.status not in ('open', 'booking', 'confirmed') or v_m.starts_at <= now() then raise exception 'match_not_joinable'; end if;
  if p_team not in (1, 2) then raise exception 'team_full'; end if;
  if v_p.team = p_team then return; end if;
  if not public.team_has_room(v_m, p_team, v_p.id) then raise exception 'team_full'; end if;
  update public.participants set team = p_team where id = v_p.id;
end $$;
revoke execute on function public.set_team(uuid, smallint) from public, anon, authenticated;
grant execute on function public.set_team(uuid, smallint) to authenticated;

-- ---------------------------------------------------------------- private matches, note, duration
alter table public.matches
  add column is_private boolean not null default false,
  add column note text check (char_length(note) <= 500);

-- create_match (0032) + duration check, private flag and note.
drop function public.create_match(uuid, timestamptz, match_format_t, int, int, int, int, boolean, level_t, boolean, text);
create function public.create_match(
  p_pitch_id uuid,
  p_starts_at timestamptz,
  p_format match_format_t,
  p_pitch_price_kurus int,
  p_duration_minutes int default 60,
  p_min_players int default null,
  p_deadline_hours int default 3,
  p_women_only boolean default false,
  p_level level_t default null,
  p_as_owner boolean default false,
  p_field_label text default null,
  p_is_private boolean default false,
  p_note text default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_prof public.profiles;
  v_cap int := case p_format when '5v5' then 10 when '6v6' then 12 when '7v7' then 14 else 16 end;
  v_seat int;
  v_id uuid;
  v_field text;
begin
  select * into v_prof from public.profiles where id = v_user;
  if v_prof.id is null or v_prof.deleted_at is not null then raise exception 'profile_required'; end if;
  if v_prof.is_on_hold or v_prof.is_banned then raise exception 'account_on_hold'; end if;
  if p_deadline_hours not in (1,3,6,24) then raise exception 'invalid_deadline'; end if;
  if p_duration_minutes not in (60, 90, 120) then raise exception 'invalid_duration'; end if;
  if p_starts_at < now() + make_interval(hours => p_deadline_hours) then raise exception 'starts_too_soon'; end if;
  if p_women_only and v_prof.gender <> 'female' and not p_as_owner then raise exception 'women_only_organizer'; end if;
  if not exists (select 1 from public.pitches where id = p_pitch_id and status in ('approved', 'unverified')) then
    raise exception 'pitch_not_available';
  end if;
  if exists (select 1 from public.pitches where id = p_pitch_id and is_public) then p_pitch_price_kurus := 0; end if;
  p_note := nullif(btrim(p_note), '');

  if p_as_owner then
    -- Owner hosting at their own pitch: no seat for them, a field is booked instead of a person.
    v_field := public.resolve_field_label(p_pitch_id, v_user, p_field_label);
    perform public.assert_owner_slot(v_user, p_pitch_id, v_field, p_starts_at, p_starts_at + make_interval(mins => p_duration_minutes));
  else
    perform public.assert_organizer_slot(v_user, p_starts_at, p_starts_at + make_interval(mins => p_duration_minutes));
  end if;

  -- seat price: ceil(pitch/capacity) rounded UP to the next 5 ₺ (500 kuruş)
  v_seat := (ceil(ceil(p_pitch_price_kurus::numeric / v_cap) / 500) * 500)::int;

  insert into public.matches(organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, women_only, level, join_deadline,
      owner_hosted, field_label, is_private, note)
  values (v_user, p_pitch_id, p_starts_at, p_starts_at + make_interval(mins => p_duration_minutes), p_format, v_cap,
      coalesce(p_min_players, v_cap - 2), p_pitch_price_kurus, v_seat, public.cfg_int('service_fee_kurus'),
      p_women_only, p_level, p_starts_at - make_interval(hours => p_deadline_hours),
      p_as_owner, v_field, p_is_private, p_note)
  returning id into v_id;

  -- organizer's own seat: reserved, no service fee (owners hosting at their pitch don't play)
  if not p_as_owner then
    insert into public.participants(match_id, user_id, status, is_organizer) values (v_id, v_user, 'reserved', true);
  end if;

  if v_prof.created_at > now() - interval '24 hours' then
    perform public.log_event(v_user, 'create_match_new_account', v_id);
  end if;
  perform public.log_event(v_user, 'create_match', v_id);
  return v_id;
end $$;
revoke execute on function public.create_match(uuid, timestamptz, match_format_t, int, int, int, int, boolean, level_t, boolean, text, boolean, text) from public, anon, authenticated;
grant execute on function public.create_match(uuid, timestamptz, match_format_t, int, int, int, int, boolean, level_t, boolean, text, boolean, text) to authenticated;

-- Private matches are not listed in Explore and don't notify favorites; the link still opens them.
create or replace function public.list_matches(
  p_lat float8, p_lng float8,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_format match_format_t default null,
  p_max_distance_km numeric default null,
  p_level level_t default null,
  p_women_only boolean default false,
  p_near_threshold boolean default false,
  p_partner_only boolean default false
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
    and pt.city = caller.city
    and (not m.women_only or caller.gender = 'female')
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = m.organizer_id)
         or (b.blocker_id = m.organizer_id and b.blocked_id = auth.uid())
    )
  order by public.haversine_m(p_lat, p_lng, pt.lat, pt.lng) asc
$$;

drop trigger matches_notify_favorites on public.matches;
create trigger matches_notify_favorites after insert on public.matches
  for each row when (not new.is_private) execute function public.notify_favorites();

-- notify_seat_left (0036) + skip private matches.
create or replace function public.notify_seat_left()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_m public.matches;
begin
  select * into v_m from public.matches where id = new.match_id;
  if v_m.is_private or v_m.status not in ('open', 'booking', 'confirmed') or v_m.starts_at <= now()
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

-- ---------------------------------------------------------------- match_json (0032) + new fields
-- Age is computed here; the birth year itself never leaves the profile owner's own row.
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
    'isPrivate', p_match.is_private, 'note', p_match.note,
    'rescheduledAt', p_match.rescheduled_at, 'previousStartsAt', p_match.previous_starts_at,
    'canLeaveFree', exists (select 1 from public.participants me
      where me.match_id = p_match.id and me.user_id = auth.uid() and me.status in ('held', 'reserved')
        and public.free_leave_after_reschedule(p_match, me)),
    'participants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', part.id,
        'person', jsonb_build_object('id', pr.id, 'firstName', pr.first_name, 'lastName', pr.last_name, 'verified', pr.trust <> 'new',
          'age', extract(year from now())::int - pr.birth_year, 'positions', pr.positions),
        'status', part.status, 'isOrganizer', part.is_organizer, 'cashCollected', part.cash_collected,
        'team', part.team
      ) order by part.is_organizer desc, part.created_at, part.id)
      from public.participants part join public.profiles pr on pr.id = part.user_id
      where part.match_id = p_match.id and part.status in ('held', 'reserved', 'checked_in', 'no_show')
    ), '[]'::jsonb)
  )
$$;
