-- 10m (2026-10-27): sign-up asks the role. A pitch admin skips the player card, claims the facility and
-- works in owner mode at once: hours they open are `pending` and matches they open are `draft`, seen only
-- by them until the claim is approved (by an admin when the pitch has no Sahip, else by the Sahip).
-- Approval publishes them, rejection removes them. Any managed pitch posts hours; Partner is a badge.

-- ---------------------------------------------------------------- admin-only profiles
-- An admin who doesn't play has a name and city only; becoming a player needs the birth year (0052).
alter table public.profiles add column is_player boolean not null default true;

create or replace function public.check_birth_year()
returns trigger language plpgsql set search_path = public as $$
begin
  if (tg_op = 'INSERT' or new.birth_year is distinct from old.birth_year or new.is_player is distinct from old.is_player)
     and (new.is_player or new.birth_year is not null)
     and (new.birth_year is null
          or extract(year from now())::int - new.birth_year not between 18 and 99) then
    raise exception 'invalid_birth_year';
  end if;
  return new;
end $$;
drop trigger profiles_birth_year on public.profiles;
create trigger profiles_birth_year before insert or update of birth_year, is_player on public.profiles
  for each row execute function public.check_birth_year();

-- 0033's positions sync: an admin who doesn't play has none; becoming a player needs one.
create or replace function public.profiles_positions_sync() returns trigger
language plpgsql set search_path = public as $$
begin
  if cardinality(new.positions) = 0 and new.position is not null then
    new.positions := array[new.position];
  elsif tg_op = 'UPDATE' and new.position is distinct from old.position and new.positions = old.positions
        and new.position is not null then
    new.positions := array[new.position] || array_remove(old.positions, new.position);
  end if;
  new.positions := array(select x from (select distinct on (x) x, i from unnest(new.positions) with ordinality u(x, i)
                                        order by x, i) d order by i);
  new.position := new.positions[1];
  if new.deleted_at is null and new.is_player and cardinality(new.positions) = 0
     and (tg_op = 'INSERT' or old.positions is distinct from new.positions or old.is_player is distinct from new.is_player) then
    raise exception 'positions_required' using errcode = 'check_violation';
  end if;
  return new;
end $$;
drop trigger profiles_positions_sync on public.profiles;
create trigger profiles_positions_sync before insert or update of positions, position, is_player on public.profiles
  for each row execute function public.profiles_positions_sync();

-- ---------------------------------------------------------------- pending hours
alter table public.pitch_slots add column pending boolean not null default false;
drop policy pitch_slots_read on public.pitch_slots;
create policy pitch_slots_read on public.pitch_slots for select to authenticated
  using ((match_id is null and not pending) or public.manages_pitch(pitch_id) or created_by = auth.uid());

-- A verified owner, or someone whose claim on the pitch is pending: they may prepare hours and drafts.
create or replace function public.prepares_pitch(p_pitch_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.manages_pitch(p_pitch_id) or exists (
    select 1 from public.pitch_owners where pitch_id = p_pitch_id and user_id = auth.uid() and status = 'pending')
$$;
revoke execute on function public.prepares_pitch(uuid) from public, anon;
grant execute on function public.prepares_pitch(uuid) to authenticated;

-- The fields an owner works with: the pitch's, or (pending, and the pitch has no Sahip) the ones in the
-- claim, which approve_claim applies when they become Sahip.
create or replace function public.owner_field_labels(p_pitch_id uuid, p_user uuid)
returns text[] language sql stable security definer set search_path = public as $$
  select coalesce((
    select o.field_labels from public.pitch_owners o
    where o.pitch_id = p_pitch_id and o.user_id = p_user and o.status = 'pending' and cardinality(o.field_labels) > 0
      and not exists (select 1 from public.pitch_owners s where s.pitch_id = p_pitch_id and s.role = 'sahip' and s.status = 'verified')),
    public.pitch_field_labels(p_pitch_id))
$$;
revoke execute on function public.owner_field_labels(uuid, uuid) from public, anon, authenticated;

-- 0021 + a pending claimant, with owner_field_labels.
create or replace function public.resolve_field_label(p_pitch_id uuid, p_user uuid, p_label text)
returns text language plpgsql stable security definer set search_path = public as $$
declare v_labels text[];
begin
  if not exists (select 1 from public.pitch_owners where pitch_id = p_pitch_id and user_id = p_user and status in ('verified', 'pending')) then
    raise exception 'not_owner';
  end if;
  v_labels := public.owner_field_labels(p_pitch_id, p_user);
  if p_label is null then
    if array_length(v_labels, 1) = 1 then return v_labels[1]; end if;
    raise exception 'field_required';
  end if;
  if not (p_label = any(v_labels)) then raise exception 'invalid_field'; end if;
  return p_label;
end $$;
revoke execute on function public.resolve_field_label(uuid, uuid, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- 0061's functions, draft-aware
create or replace function public.assert_owner_slot(p_user uuid, p_pitch_id uuid, p_field text, p_starts timestamptz, p_ends timestamptz,
  p_slot_ids uuid[] default '{}')
returns void language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.matches
      where organizer_id = p_user and pitch_id = p_pitch_id and owner_hosted and status in ('draft', 'open', 'booking', 'confirmed'))
     >= 10 * (select pitch_count from public.pitches where id = p_pitch_id) then
    raise exception 'organizer_limit_reached';
  end if;
  if exists (select 1 from public.matches
      where pitch_id = p_pitch_id and field_label = p_field and (status in ('open', 'booking', 'confirmed') or (status = 'draft' and organizer_id = p_user))
        and tstzrange(starts_at, ends_at) && tstzrange(p_starts, p_ends)) then
    raise exception 'field_time_conflict';
  end if;
  if exists (select 1 from public.pitch_slots
      where pitch_id = p_pitch_id and field_label = p_field and match_id is null and not (id = any(p_slot_ids))
        and (not pending or created_by = p_user)
        and tstzrange(starts_at, ends_at) && tstzrange(p_starts, p_ends)) then
    raise exception 'slot_posted';
  end if;
end $$;
revoke execute on function public.assert_owner_slot(uuid, uuid, text, timestamptz, timestamptz, uuid[]) from public, anon, authenticated;

create or replace function public.post_slots(p_pitch_id uuid, p_items jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_item jsonb; v_start timestamptz; v_field text; v_price int; v_n int := 0;
  v_labels text[] := public.owner_field_labels(p_pitch_id, auth.uid());
  v_pending boolean := not public.manages_pitch(p_pitch_id);
begin
  if not public.prepares_pitch(p_pitch_id) then raise exception 'not_owner'; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) not between 1 and 200 then raise exception 'invalid_items'; end if;
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_field := v_item ->> 'field';
    v_start := (v_item ->> 'startsAt')::timestamptz;
    v_price := (v_item ->> 'priceKurus')::int;
    if v_field is null or not (v_field = any(v_labels)) then raise exception 'invalid_field'; end if;
    if v_start is null or date_trunc('hour', v_start) <> v_start or v_start <= now()
       or v_start > now() + make_interval(days => public.cfg_int('slot_days_ahead')) then
      raise exception 'invalid_time';
    end if;
    if v_price is null or v_price < 0 then raise exception 'invalid_price'; end if;
    if exists (select 1 from public.matches
        where pitch_id = p_pitch_id and field_label = v_field
          and (status in ('open', 'booking', 'confirmed') or (status = 'draft' and organizer_id = auth.uid()))
          and tstzrange(starts_at, ends_at) && tstzrange(v_start, v_start + interval '1 hour')) then
      raise exception 'field_time_conflict';
    end if;
    begin
      insert into public.pitch_slots (pitch_id, field_label, starts_at, ends_at, price_kurus, created_by, pending)
      values (p_pitch_id, v_field, v_start, v_start + interval '1 hour', v_price, auth.uid(), v_pending);
    exception when exclusion_violation then raise exception 'slot_overlap';
    end;
    v_n := v_n + 1;
  end loop;
  perform public.log_event(auth.uid(), 'post_slots', null, jsonb_build_object('pitch_id', p_pitch_id, 'count', v_n));
  return v_n;
end $$;
revoke execute on function public.post_slots(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.post_slots(uuid, jsonb) to authenticated;

-- Only an hour nobody booked; a booked one goes through owner_cancel_booking.
create or replace function public.close_slot(p_slot_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_s public.pitch_slots;
begin
  select * into v_s from public.pitch_slots where id = p_slot_id for update;
  if v_s.id is null or not (public.manages_pitch(v_s.pitch_id) or (v_s.pending and v_s.created_by = auth.uid())) then
    raise exception 'not_owner';
  end if;
  if v_s.match_id is not null then raise exception 'slot_booked'; end if;
  delete from public.pitch_slots where id = p_slot_id;
end $$;
revoke execute on function public.close_slot(uuid) from public, anon, authenticated;
grant execute on function public.close_slot(uuid) to authenticated;

-- 0061's create_match: drafts for pending owners, no Partner check, pending hours only for their maker.
create or replace function public.create_match(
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
  p_bench_slots int default 0,
  p_slot_ids uuid[] default null,
  p_kadro_bende boolean default false
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_prof public.profiles;
  v_cap int := case p_format when '5v5' then 10 when '6v6' then 12 when '7v7' then 14 else 16 end;
  v_seat int;
  v_id uuid;
  v_field text;
  v_slots public.pitch_slots[];
  v_n int := coalesce(cardinality(p_slot_ids), 0);
  v_booked boolean;
  v_fill timestamptz;
  -- 10m: an owner whose claim is still pending prepares a draft; approval publishes it.
  v_draft boolean := p_as_owner and not public.manages_pitch(p_pitch_id);
begin
  select * into v_prof from public.profiles where id = v_user;
  if v_prof.id is null or v_prof.deleted_at is not null then raise exception 'profile_required'; end if;
  if v_prof.is_on_hold or v_prof.is_banned then raise exception 'account_on_hold'; end if;
  if not p_as_owner and v_prof.paused_until > now() then raise exception 'paused'; end if;
  if p_deadline_hours not in (1,3,6,24) then raise exception 'invalid_deadline'; end if;
  if p_duration_minutes not in (60, 90, 120) then raise exception 'invalid_duration'; end if;
  if p_bench_slots not between 0 and 3 then raise exception 'invalid_bench'; end if;

  -- Posted hours: they set the start, the field and the price (the price sent by the app is ignored).
  if v_n > 0 then
    perform 1 from public.pitch_slots where id = any(p_slot_ids) for update;
    select array_agg(ps order by ps.starts_at) into v_slots from public.pitch_slots ps where ps.id = any(p_slot_ids);
    if coalesce(cardinality(v_slots), 0) <> v_n or v_n > 2 then raise exception 'slot_taken'; end if;
    if exists (select 1 from unnest(v_slots) s where s.match_id is not null or s.pitch_id <> p_pitch_id or s.field_label <> v_slots[1].field_label
                 or (s.pending and s.created_by <> v_user) or (v_draft and not s.pending))
       or (v_n = 2 and v_slots[2].starts_at <> v_slots[1].ends_at) then
      raise exception 'slot_taken';
    end if;
    if (v_n = 1 and p_duration_minutes <> 60) or (v_n = 2 and p_duration_minutes = 60) then raise exception 'invalid_duration'; end if;
    p_starts_at := v_slots[1].starts_at;
    p_pitch_price_kurus := (select sum(s.price_kurus) from unnest(v_slots) s);
    p_field_label := v_slots[1].field_label;
  elsif p_kadro_bende then
    raise exception 'slot_required';
  end if;
  v_booked := v_n > 0 and not p_as_owner;

  if p_starts_at < now() + make_interval(hours => p_deadline_hours) then raise exception 'starts_too_soon'; end if;
  if p_women_only and v_prof.gender <> 'female' and not p_as_owner then raise exception 'women_only_organizer'; end if;
  if not exists (select 1 from public.pitches where id = p_pitch_id
                 and (status in ('approved', 'unverified') or (v_draft and status = 'pending'))) then
    raise exception 'pitch_not_available';
  end if;
  if exists (select 1 from public.pitches where id = p_pitch_id and is_public) then p_pitch_price_kurus := 0; end if;
  p_note := nullif(btrim(p_note), '');

  if v_booked then
    if p_kadro_bende and not (v_prof.matches_played >= 2 and coalesce(v_prof.reliability, 0) >= 0.8) then
      raise exception 'kadro_bende_not_eligible';
    end if;
    if not p_kadro_bende then
      v_fill := p_starts_at - make_interval(hours => public.cfg_int('slot_fill_hours'));
      if v_fill <= now() then raise exception 'slot_too_soon'; end if;
    end if;
    if (select count(*) from public.matches where organizer_id = v_user and booked_hour
          and status in ('open', 'booking', 'confirmed') and starts_at > now())
       >= (case when v_prof.trust = 'new' then 1 else 2 end) then
      raise exception 'booking_limit';
    end if;
  end if;

  if p_as_owner then
    -- Owner hosting at their own pitch: no seat for them, a field is booked instead of a person.
    v_field := public.resolve_field_label(p_pitch_id, v_user, p_field_label);
    perform public.assert_owner_slot(v_user, p_pitch_id, v_field, p_starts_at, p_starts_at + make_interval(mins => p_duration_minutes), coalesce(p_slot_ids, '{}'));
  else
    perform public.assert_organizer_slot(v_user, p_starts_at, p_starts_at + make_interval(mins => p_duration_minutes));
    if v_booked then v_field := p_field_label; end if;
  end if;

  -- seat price: ceil(pitch/capacity) rounded UP to the next 5 ₺ (500 kuruş)
  v_seat := (ceil(ceil(p_pitch_price_kurus::numeric / v_cap) / 500) * 500)::int;

  insert into public.matches(organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, women_only, level, join_deadline,
      owner_hosted, field_label, is_private, note, bench_slots, booked_hour, fill_by, kadro_bende, status)
  values (v_user, p_pitch_id, p_starts_at, p_starts_at + make_interval(mins => p_duration_minutes), p_format, v_cap,
      coalesce(p_min_players, v_cap - 2), p_pitch_price_kurus, v_seat, public.cfg_int('service_fee_kurus'),
      p_women_only, p_level, p_starts_at - make_interval(hours => p_deadline_hours),
      p_as_owner, v_field, p_is_private, p_note, p_bench_slots, v_booked, v_fill, v_booked and p_kadro_bende,
      case when v_draft then 'draft'::match_status_t
           when v_booked and p_kadro_bende then 'confirmed'::match_status_t else 'open'::match_status_t end)
  returning id into v_id;

  -- organizer's own seat: reserved, no service fee (owners hosting at their pitch don't play)
  if not p_as_owner then
    insert into public.participants(match_id, user_id, status, is_organizer) values (v_id, v_user, 'reserved', true);
  end if;

  if v_n > 0 then
    update public.pitch_slots set match_id = v_id where id = any(p_slot_ids);
  end if;
  if v_booked then
    perform public.notify_pitch_owners(p_pitch_id, 'hour_booked', 'Sahada''dan rezervasyon',
      format('%s · %s · %s %s', v_field, to_char(p_starts_at at time zone 'Europe/Istanbul', 'DD.MM HH24:MI'),
             v_prof.first_name, left(v_prof.last_name, 1) || '.'),
      jsonb_build_object('match_id', v_id));
  end if;

  if v_prof.created_at > now() - interval '24 hours' then
    perform public.log_event(v_user, 'create_match_new_account', v_id);
  end if;
  perform public.log_event(v_user, case when v_booked then 'book_hour' else 'create_match' end, v_id);
  return v_id;
end $$;
revoke execute on function public.create_match(uuid, timestamptz, match_format_t, int, int, int, int, boolean, level_t, boolean, text, boolean, text, int, uuid[], boolean) from public, anon, authenticated;
grant execute on function public.create_match(uuid, timestamptz, match_format_t, int, int, int, int, boolean, level_t, boolean, text, boolean, text, int, uuid[], boolean) to authenticated;

-- 0061's owner screens: pending owners see only their own hours and matches, never others' phones.
create or replace function public.owner_week(p_pitch_id uuid, p_from date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_from timestamptz := (coalesce(p_from, (now() at time zone 'Europe/Istanbul')::date)::timestamp) at time zone 'Europe/Istanbul';
  v_to timestamptz := v_from + interval '7 days';
  v_verified boolean;
begin
  if not public.prepares_pitch(p_pitch_id) then raise exception 'not_owner'; end if;
  v_verified := public.manages_pitch(p_pitch_id);
  return jsonb_build_object(
    'fields', to_jsonb(public.owner_field_labels(p_pitch_id, auth.uid())),
    'verified', v_verified,
    'isPartner', (select is_partner from public.pitches where id = p_pitch_id),
    'lastPriceKurus', (select price_kurus from public.pitch_slots where pitch_id = p_pitch_id
      and (v_verified or created_by = auth.uid()) order by created_at desc limit 1),
    'slots', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'field', s.field_label, 'startsAt', s.starts_at,
        'endsAt', s.ends_at, 'priceKurus', s.price_kurus, 'matchId', case when v_verified or s.created_by = auth.uid() then s.match_id end,
        'pending', s.pending) order by s.starts_at, s.field_label)
      from public.pitch_slots s where s.pitch_id = p_pitch_id and s.starts_at >= v_from and s.starts_at < v_to
        and (not s.pending or s.created_by = auth.uid())), '[]'),
    'matches', coalesce((select jsonb_agg(public.owner_match_row(m) order by m.starts_at)
      from public.matches m where m.pitch_id = p_pitch_id and m.starts_at >= v_from and m.starts_at < v_to
        and m.status <> 'cancelled'
        and (m.organizer_id = auth.uid() or (v_verified and m.status <> 'draft'))), '[]')
  );
end $$;

create or replace function public.owner_match_row(m public.matches)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', m.id, 'startsAt', m.starts_at, 'endsAt', m.ends_at, 'field', m.field_label,
    'status', m.status, 'format', m.format, 'capacity', m.capacity, 'minPlayers', m.min_players,
    'ownerHosted', m.owner_hosted, 'bookedHour', m.booked_hour, 'kadroBende', m.kadro_bende, 'fillBy', m.fill_by,
    'seats', public.seats_confirmed(m.id),
    'checkedIn', (select count(*) from public.participants p where p.match_id = m.id and p.status = 'checked_in'),
    'organizer', case when m.owner_hosted then null else (select jsonb_build_object('id', o.id,
        'name', o.first_name || ' ' || left(o.last_name, 1) || '.',
        'phone', case when m.booked_hour then (select '+' || ltrim(u.phone, '+') from auth.users u where u.id = o.id) end,
        'attendancePct', round(o.reliability * 100)::int)
      from public.profiles o where o.id = m.organizer_id) end)
$$;
revoke execute on function public.owner_match_row(public.matches) from public, anon, authenticated;
revoke execute on function public.owner_week(uuid, date) from public, anon, authenticated;
grant execute on function public.owner_week(uuid, date) to authenticated;

-- One match for the owner: the row above plus the players, for "Geldi".
create or replace function public.owner_match(p_match_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_m public.matches;
begin
  select * into v_m from public.matches where id = p_match_id;
  if v_m.id is null or not (public.manages_pitch(v_m.pitch_id) or (v_m.organizer_id = auth.uid() and public.prepares_pitch(v_m.pitch_id))) then
    raise exception 'not_owner';
  end if;
  return public.owner_match_row(v_m) || jsonb_build_object(
    'pitchId', v_m.pitch_id,
    'pitchName', (select name from public.pitches where id = v_m.pitch_id),
    'players', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', pr.first_name || ' ' || left(pr.last_name, 1) || '.',
        'status', p.status, 'checkinMethod', p.checkin_method, 'isOrganizer', p.is_organizer, 'bench', p.bench)
        order by p.is_organizer desc, p.created_at)
      from public.participants p join public.profiles pr on pr.id = p.user_id
      where p.match_id = p_match_id and p.status in ('reserved', 'checked_in', 'no_show')), '[]'));
end $$;
revoke execute on function public.owner_match(uuid) from public, anon, authenticated;
grant execute on function public.owner_match(uuid) to authenticated;

-- Rapor: one Istanbul month.
create or replace function public.owner_report(p_pitch_id uuid, p_month date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_from timestamptz := (date_trunc('month', coalesce(p_month, (now() at time zone 'Europe/Istanbul')::date))::timestamp) at time zone 'Europe/Istanbul';
  v_to timestamptz := ((date_trunc('month', coalesce(p_month, (now() at time zone 'Europe/Istanbul')::date)) + interval '1 month')::timestamp) at time zone 'Europe/Istanbul';
  v_verified boolean;
begin
  if not public.prepares_pitch(p_pitch_id) then raise exception 'not_owner'; end if;
  v_verified := public.manages_pitch(p_pitch_id);
  return (
    with ms as (select * from public.matches where pitch_id = p_pitch_id and starts_at >= v_from and starts_at < v_to
                  and status <> 'draft' and (v_verified or organizer_id = auth.uid())),
    sl as (select * from public.pitch_slots where pitch_id = p_pitch_id and starts_at >= v_from and starts_at < v_to
                  and not pending and (v_verified or created_by = auth.uid()))
    select jsonb_build_object(
      'month', to_char(v_from at time zone 'Europe/Istanbul', 'YYYY-MM'),
      'played', (select count(*) from ms where status = 'played'),
      'players', (select count(*) from public.participants p join ms on ms.id = p.match_id where ms.status = 'played' and p.status = 'checked_in'),
      'bookedPlayed', (select count(*) from ms where status = 'played' and booked_hour),
      'hoursPosted', (select count(*) from sl),
      'hoursBooked', (select count(*) from sl where match_id is not null),
      'cancelled', (select count(*) from ms where status = 'cancelled' and booked_hour))
  );
end $$;
revoke execute on function public.owner_report(uuid, date) from public, anon, authenticated;
grant execute on function public.owner_report(uuid, date) to authenticated;

-- ---------------------------------------------------------------- publish / discard on review
-- Approval: pending hours go public (past ones are dropped); drafts open unless their join deadline
-- passed or the field got taken meanwhile, then run the normal lifecycle (owner-hosted confirm).
create or replace function public.publish_drafts(p_pitch_id uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_m public.matches; v_hours int; v_matches int := 0;
begin
  delete from public.pitch_slots where pitch_id = p_pitch_id and created_by = p_user and pending and match_id is null and starts_at <= now();
  update public.pitch_slots set pending = false where pitch_id = p_pitch_id and created_by = p_user and pending;
  get diagnostics v_hours = row_count;
  for v_m in select * from public.matches where pitch_id = p_pitch_id and organizer_id = p_user and status = 'draft' order by starts_at loop
    if v_m.join_deadline <= now() or exists (select 1 from public.matches o
        where o.pitch_id = v_m.pitch_id and o.field_label = v_m.field_label and o.id <> v_m.id
          and o.status in ('open', 'booking', 'confirmed') and tstzrange(o.starts_at, o.ends_at) && tstzrange(v_m.starts_at, v_m.ends_at)) then
      update public.matches set status = 'cancelled' where id = v_m.id;
    else
      update public.matches set status = 'open' where id = v_m.id;
      perform public.run_lifecycle_for_match(v_m.id);
      v_matches := v_matches + 1;
    end if;
  end loop;
  if v_hours + v_matches > 0 then
    perform public.notify(p_user, 'owner_published', 'Hazırladıkların yayında',
      format('%s boş saat ve %s maç artık oyunculara açık.', v_hours, v_matches), jsonb_build_object('pitch_id', p_pitch_id));
  end if;
end $$;
revoke execute on function public.publish_drafts(uuid, uuid) from public, anon, authenticated;

create or replace function public.discard_drafts(p_pitch_id uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.matches set status = 'cancelled' where pitch_id = p_pitch_id and organizer_id = p_user and status = 'draft';
  delete from public.pitch_slots where pitch_id = p_pitch_id and created_by = p_user and pending;
end $$;
revoke execute on function public.discard_drafts(uuid, uuid) from public, anon, authenticated;

-- 0060 + publish_drafts.
create or replace function public.approve_claim(p_pitch_id uuid, p_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_labels text[]; v_sahip boolean := not exists (
  select 1 from public.pitch_owners where pitch_id = p_pitch_id and role = 'sahip' and status = 'verified');
begin
  update public.pitch_owners set status = 'verified', verified_at = now(), escalated = false,
         role = case when v_sahip then 'sahip' else 'yonetici' end
   where pitch_id = p_pitch_id and user_id = p_user_id and status = 'pending'
  returning field_labels into v_labels;
  if not found then raise exception 'not_pending'; end if;
  update public.pitches set status = 'approved', verified_at = coalesce(verified_at, now()), updated_at = now()
   where id = p_pitch_id and status in ('pending', 'unverified', 'approved');
  if v_sahip and cardinality(v_labels) > 0 then
    update public.pitches set field_labels = v_labels, pitch_count = cardinality(v_labels), updated_at = now() where id = p_pitch_id;
  end if;
  perform public.notify(p_user_id, 'owner_verified', 'Saha sahipliğin onaylandı',
    'Artık sahanın bilgilerini düzenleyebilir ve saha sahibi olarak maç kurabilirsin.', jsonb_build_object('pitch_id', p_pitch_id));
  perform public.publish_drafts(p_pitch_id, p_user_id);
end $$;
revoke execute on function public.approve_claim(uuid, uuid) from public, anon, authenticated;

-- 0060 + discard_drafts on reject.
create or replace function public.admin_review_claim(p_pitch_id uuid, p_user_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_approve then perform public.approve_claim(p_pitch_id, p_user_id);
  else
    update public.pitch_owners set status = 'rejected', escalated = false
     where pitch_id = p_pitch_id and user_id = p_user_id and status = 'pending';
    if not found then raise exception 'not_pending'; end if;
    perform public.discard_drafts(p_pitch_id, p_user_id);
  end if;
end $$;

create or replace function public.owner_review_claim(p_pitch_id uuid, p_user_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_pitch_sahip(p_pitch_id) then raise exception 'not_sahip'; end if;
  if p_approve then perform public.approve_claim(p_pitch_id, p_user_id);
  else
    update public.pitch_owners set status = 'rejected'
     where pitch_id = p_pitch_id and user_id = p_user_id and status = 'pending';
    if not found then raise exception 'not_pending'; end if;
    perform public.discard_drafts(p_pitch_id, p_user_id);
    perform public.notify(p_user_id, 'owner_rejected', 'Yönetici isteğin reddedildi',
      'Sahanın sahibi isteğini onaylamadı. Bir yanlışlık varsa sahayı yeniden talep et; talebin Sahada ekibine gider.', jsonb_build_object('pitch_id', p_pitch_id));
  end if;
end $$;
revoke execute on function public.owner_review_claim(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.owner_review_claim(uuid, uuid, boolean) to authenticated;

-- ---------------------------------------------------------------- drafts stay out of sight
-- Favorites hear about a match when it's public: at insert, or when its draft is published.
drop trigger matches_notify_favorites on public.matches;
create trigger matches_notify_favorites after insert on public.matches
  for each row when (not new.is_private and new.status <> 'draft') execute function public.notify_favorites();
create trigger matches_notify_favorites_published after update of status on public.matches
  for each row when (old.status = 'draft' and new.status = 'open' and not new.is_private) execute function public.notify_favorites();

-- get_pitch (0051): the last match ignores drafts.
create or replace function public.get_pitch(p_id uuid, p_lat float8, p_lng float8)
returns jsonb language sql stable security definer set search_path = public as $$
  select public.pitch_json(p, p_lat, p_lng) || jsonb_build_object('lastMatch', (
    select jsonb_build_object('format', m.format, 'pitchPriceKurus', m.pitch_price_kurus)
    from public.matches m
    where m.pitch_id = p.id and m.status not in ('cancelled', 'draft')
    order by m.starts_at desc
    limit 1),
    'photos', (select coalesce(jsonb_agg(o.name order by o.name), '[]') from storage.objects o
               where o.bucket_id = 'pitch-photos' and o.name like p.id::text || '/%'))
  from public.pitches p
  where p.id = p_id and p.status in ('approved', 'unverified')
$$;
