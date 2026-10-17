-- "Yedek oyuncu" (BUILD_PLAN 10a): up to 3 bench seats on top of the two sides. Bench players don't
-- count toward capacity or the confirmation threshold. They join once the field is full, sit on no
-- side, pay the same seat price at the pitch, and move up (first come first) when a field seat frees
-- before kick-off.

alter table public.matches add column bench_slots smallint not null default 0 check (bench_slots between 0 and 3);
alter table public.participants add column bench boolean not null default false,
  add constraint participants_bench_no_team check (not bench or team is null);

-- Field seats only. Every capacity and threshold check (reserve, lifecycle, near-threshold filter,
-- "1 yer kaldı") goes through these two, so bench seats stay out of all of them.
create or replace function public.seats_taken(p_match uuid) returns int
language sql stable as $$
  select count(*)::int from public.participants
  where match_id = p_match and status in ('held','reserved','checked_in') and not bench
$$;

create or replace function public.seats_confirmed(p_match uuid) returns int
language sql stable as $$
  select count(*)::int from public.participants
  where match_id = p_match and status in ('reserved','checked_in') and not bench
$$;

create or replace function public.bench_taken(p_match uuid) returns int
language sql stable as $$
  select count(*)::int from public.participants
  where match_id = p_match and status in ('held','reserved','checked_in') and bench
$$;

-- assign_team (0039): bench seats get no side.
create or replace function public.assign_team()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.team is null and not new.bench then
    select case when count(*) filter (where team = 2) < count(*) filter (where team = 1) then 2 else 1 end
      into new.team
    from public.participants
    where match_id = new.match_id and status in ('held', 'reserved', 'checked_in') and not bench;
  end if;
  return new;
end $$;

-- A field seat freed before kick-off: the longest-waiting bench player takes it, on the emptier side.
create or replace function public.promote_bench()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_m public.matches; v_next public.participants; v_pitch text;
begin
  select * into v_m from public.matches where id = new.match_id for update;
  if v_m.status not in ('open', 'booking', 'confirmed') or v_m.starts_at <= now()
     or public.seats_taken(v_m.id) >= v_m.capacity then
    return null;
  end if;
  select * into v_next from public.participants
  where match_id = v_m.id and bench and status in ('held', 'reserved', 'checked_in')
  order by created_at, id limit 1;
  if v_next.id is null then return null; end if;

  update public.participants set bench = false, team = (
      select case when count(*) filter (where team = 2) < count(*) filter (where team = 1) then 2 else 1 end
      from public.participants
      where match_id = v_m.id and status in ('held', 'reserved', 'checked_in') and not bench)
    where id = v_next.id;
  select name into v_pitch from public.pitches where id = v_m.pitch_id;
  perform public.notify(v_next.user_id, 'bench_promoted', 'Kadroya girdin',
    format('%s · %s · Yedekten sahaya geçtin.', v_pitch, to_char(v_m.starts_at at time zone 'Europe/Istanbul', 'DD.MM HH24:MI')),
    jsonb_build_object('match_id', v_m.id));
  return null;
end $$;
revoke execute on function public.promote_bench() from public, anon, authenticated;
create trigger participants_promote_bench after update of status on public.participants
  for each row when (old.status in ('held', 'reserved', 'checked_in') and new.status not in ('held', 'reserved', 'checked_in') and not old.bench)
  execute function public.promote_bench();

-- reserve_seat (0039) + bench.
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

-- create_match (0039) + p_bench_slots. The old signature is dropped so PostgREST has one candidate.
drop function public.create_match(uuid, timestamptz, match_format_t, int, int, int, int, boolean, level_t, boolean, text, boolean, text);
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
  p_note text default null,
  p_bench_slots int default 0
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
  if p_bench_slots not between 0 and 3 then raise exception 'invalid_bench'; end if;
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
      owner_hosted, field_label, is_private, note, bench_slots)
  values (v_user, p_pitch_id, p_starts_at, p_starts_at + make_interval(mins => p_duration_minutes), p_format, v_cap,
      coalesce(p_min_players, v_cap - 2), p_pitch_price_kurus, v_seat, public.cfg_int('service_fee_kurus'),
      p_women_only, p_level, p_starts_at - make_interval(hours => p_deadline_hours),
      p_as_owner, v_field, p_is_private, p_note, p_bench_slots)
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
revoke execute on function public.create_match(uuid, timestamptz, match_format_t, int, int, int, int, boolean, level_t, boolean, text, boolean, text, int) from public, anon, authenticated;
grant execute on function public.create_match(uuid, timestamptz, match_format_t, int, int, int, int, boolean, level_t, boolean, text, boolean, text, int) to authenticated;

-- repeat_match (0021) + bench_slots.
create or replace function public.repeat_match(p_match_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_prof public.profiles;
  v_old public.matches;
  v_id uuid;
begin
  select * into v_prof from public.profiles where id = v_user;
  if v_prof.id is null or v_prof.deleted_at is not null then raise exception 'profile_required'; end if;
  if v_prof.is_on_hold or v_prof.is_banned then raise exception 'account_on_hold'; end if;

  select * into v_old from public.matches where id = p_match_id and organizer_id = v_user;
  if v_old.id is null then raise exception 'not_organizer'; end if;
  if v_old.status not in ('played', 'confirmed') then raise exception 'not_repeatable'; end if;

  if v_old.owner_hosted then
    perform public.assert_owner_slot(v_user, v_old.pitch_id, v_old.field_label, v_old.starts_at + interval '7 days', v_old.ends_at + interval '7 days');
  else
    perform public.assert_organizer_slot(v_user, v_old.starts_at + interval '7 days', v_old.ends_at + interval '7 days');
  end if;

  insert into public.matches(organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, women_only, level, join_deadline,
      repeat_of, priority_until, owner_hosted, field_label, bench_slots)
  values (v_user, v_old.pitch_id, v_old.starts_at + interval '7 days', v_old.ends_at + interval '7 days',
      v_old.format, v_old.capacity, v_old.min_players, v_old.pitch_price_kurus, v_old.seat_price_kurus,
      v_old.service_fee_kurus, v_old.women_only, v_old.level,
      -- same lead time (starts_at - join_deadline) the original match used
      (v_old.starts_at + interval '7 days') - (v_old.starts_at - v_old.join_deadline),
      p_match_id, now() + interval '24 hours', v_old.owner_hosted, v_old.field_label, v_old.bench_slots)
  returning id into v_id;

  if not v_old.owner_hosted then
    insert into public.participants(match_id, user_id, status, is_organizer) values (v_id, v_user, 'reserved', true);
  end if;
  perform public.log_event(v_user, 'repeat_match', v_id);
  return v_id;
end $$;

-- match_json (0039) + benchSlots and each seat's bench flag.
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
          'age', extract(year from now())::int - pr.birth_year, 'positions', pr.positions),
        'status', part.status, 'isOrganizer', part.is_organizer, 'cashCollected', part.cash_collected,
        'team', part.team, 'bench', part.bench
      ) order by part.is_organizer desc, part.created_at, part.id)
      from public.participants part join public.profiles pr on pr.id = part.user_id
      where part.match_id = p_match.id and part.status in ('held', 'reserved', 'checked_in', 'no_show')
    ), '[]'::jsonb)
  )
$$;
