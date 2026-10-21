-- 10l (2026-10-21): partner pitches post empty hours ("Boş saatler"); a player books one in Maç kur like a
-- hotel room (no call: the pitch already said yes). A booked hour must reach its minimum 12 h before
-- kick-off or it cancels and the hour returns to the pitch. "Kadro bende": a reliable organizer takes the
-- whole hour, confirmed at once. Matches at a partner pitch's unposted hours go through the call step.

create extension if not exists btree_gist with schema extensions;

create table public.pitch_slots (
  id uuid primary key default gen_random_uuid(),
  pitch_id uuid not null references public.pitches(id) on delete cascade,
  field_label text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  price_kurus int not null check (price_kurus between 0 and 10000000),
  match_id uuid references public.matches(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  constraint pitch_slots_no_overlap exclude using gist (pitch_id with =, field_label with =, tstzrange(starts_at, ends_at) with &&)
);
create index pitch_slots_match on public.pitch_slots (match_id) where match_id is not null;
create index pitch_slots_pitch_time on public.pitch_slots (pitch_id, starts_at);
alter table public.pitch_slots enable row level security;
-- Free hours are public; a booked hour is visible to the pitch's owners. Writes only through RPCs.
create policy pitch_slots_read on public.pitch_slots for select to authenticated
  using (match_id is null or public.manages_pitch(pitch_id));

alter table public.matches
  add column booked_hour boolean not null default false,
  add column fill_by timestamptz,
  add column kadro_bende boolean not null default false;

insert into public.app_config(key, value) values ('slot_fill_hours', '12'), ('slot_days_ahead', '14')
on conflict (key) do nothing;

-- A field's labels (the pitch's own, or "Saha 1…N").
create or replace function public.pitch_field_labels(p_pitch_id uuid)
returns text[] language sql stable security definer set search_path = public as $$
  select case when coalesce(array_length(field_labels, 1), 0) > 0 then field_labels
              else (select array_agg('Saha ' || i) from generate_series(1, pitch_count) i) end
  from public.pitches where id = p_pitch_id
$$;
revoke execute on function public.pitch_field_labels(uuid) from public, anon, authenticated;

-- 0021's check + booked matches on the field + free posted hours (except the hours being used).
drop function public.assert_owner_slot(uuid, uuid, text, timestamptz, timestamptz);
create function public.assert_owner_slot(p_user uuid, p_pitch_id uuid, p_field text, p_starts timestamptz, p_ends timestamptz,
  p_slot_ids uuid[] default '{}')
returns void language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.matches
      where organizer_id = p_user and pitch_id = p_pitch_id and owner_hosted and status in ('open', 'booking', 'confirmed'))
     >= 10 * (select pitch_count from public.pitches where id = p_pitch_id) then
    raise exception 'organizer_limit_reached';
  end if;
  if exists (select 1 from public.matches
      where pitch_id = p_pitch_id and field_label = p_field and status in ('open', 'booking', 'confirmed')
        and tstzrange(starts_at, ends_at) && tstzrange(p_starts, p_ends)) then
    raise exception 'field_time_conflict';
  end if;
  if exists (select 1 from public.pitch_slots
      where pitch_id = p_pitch_id and field_label = p_field and match_id is null and not (id = any(p_slot_ids))
        and tstzrange(starts_at, ends_at) && tstzrange(p_starts, p_ends)) then
    raise exception 'slot_posted';
  end if;
end $$;
revoke execute on function public.assert_owner_slot(uuid, uuid, text, timestamptz, timestamptz, uuid[]) from public, anon, authenticated;

-- ---------------------------------------------------------------- posting hours
-- items: [{"field": "Saha 1", "startsAt": "...", "priceKurus": 240000}, ...]; each is a 60-minute hour.
create or replace function public.post_slots(p_pitch_id uuid, p_items jsonb)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_item jsonb; v_start timestamptz; v_field text; v_price int; v_n int := 0;
  v_labels text[] := public.pitch_field_labels(p_pitch_id);
begin
  if not public.manages_pitch(p_pitch_id) then raise exception 'not_owner'; end if;
  if not exists (select 1 from public.pitches where id = p_pitch_id and is_partner) then raise exception 'not_partner'; end if;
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
        where pitch_id = p_pitch_id and field_label = v_field and status in ('open', 'booking', 'confirmed')
          and tstzrange(starts_at, ends_at) && tstzrange(v_start, v_start + interval '1 hour')) then
      raise exception 'field_time_conflict';
    end if;
    begin
      insert into public.pitch_slots (pitch_id, field_label, starts_at, ends_at, price_kurus, created_by)
      values (p_pitch_id, v_field, v_start, v_start + interval '1 hour', v_price, auth.uid());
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
  if v_s.id is null or not public.manages_pitch(v_s.pitch_id) then raise exception 'not_owner'; end if;
  if v_s.match_id is not null then raise exception 'slot_booked'; end if;
  delete from public.pitch_slots where id = p_slot_id;
end $$;
revoke execute on function public.close_slot(uuid) from public, anon, authenticated;
grant execute on function public.close_slot(uuid) to authenticated;

-- ---------------------------------------------------------------- create_match (0046) + hours
drop function public.create_match(uuid, timestamptz, match_format_t, int, int, int, int, boolean, level_t, boolean, text, boolean, text, int);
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
    if exists (select 1 from unnest(v_slots) s where s.match_id is not null or s.pitch_id <> p_pitch_id or s.field_label <> v_slots[1].field_label)
       or (v_n = 2 and v_slots[2].starts_at <> v_slots[1].ends_at) then
      raise exception 'slot_taken';
    end if;
    if not exists (select 1 from public.pitches where id = p_pitch_id and is_partner) then raise exception 'not_partner'; end if;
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
  if not exists (select 1 from public.pitches where id = p_pitch_id and status in ('approved', 'unverified')) then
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
      case when v_booked and p_kadro_bende then 'confirmed'::match_status_t else 'open'::match_status_t end)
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

-- ---------------------------------------------------------------- lifecycle (0032)
-- Auto-confirm: public pitches, owner-hosted matches and booked hours. A partner pitch's unposted
-- hours go through the call step like any pitch. Booked hours must fill by fill_by (12 h before).
create or replace function public.run_lifecycle_for_match(p_match_id uuid, p_now timestamptz default now())
returns match_status_t
language plpgsql security definer set search_path = public as $$
declare
  v_m public.matches;
  v_auto boolean;
  v_conf int;
  v_checked int;
  r record;
begin
  select * into v_m from public.matches where id = p_match_id for update;
  if v_m.id is null then return null; end if;

  update public.participants set status = 'expired'
    where match_id = p_match_id and status = 'held' and hold_expires_at < p_now;

  select is_public or v_m.owner_hosted or v_m.booked_hour into v_auto from public.pitches where id = v_m.pitch_id;
  v_conf := public.seats_confirmed(p_match_id);

  if v_m.status = 'open' then
    if v_conf >= v_m.min_players then
      if v_auto then
        update public.matches set status = 'confirmed' where id = p_match_id;
        perform public.notify_match(p_match_id, 'match_confirmed', 'Maç onaylandı', 'Yeterli oyuncu toplandı.');
        return 'confirmed';
      else
        update public.matches set status = 'booking',
          booking_deadline = least(p_now + make_interval(mins => public.cfg_int('booking_window_minutes')),
                                   v_m.starts_at - interval '60 minutes')
          where id = p_match_id;
        perform public.notify(v_m.organizer_id, 'booking_window', 'Rezervasyon zamanı',
          'Yeterli oyuncu toplandı. Sahayı arayıp rezervasyonu onayla.', jsonb_build_object('match_id', p_match_id));
        return 'booking';
      end if;
    elsif p_now > coalesce(v_m.fill_by, v_m.join_deadline) then
      update public.matches set status = 'cancelled', cancelled_reason = 'not_filled' where id = p_match_id;
      perform public.notify_match(p_match_id, 'match_cancelled', 'Maç dolmadı', 'Maç yeterli oyuncuya ulaşmadı.');
      perform public.request_refunds_for_match(p_match_id, 'not_filled');
      update public.participants set status = 'cancelled_refund', cancelled_at = p_now
        where match_id = p_match_id and status in ('held','reserved');
      return 'cancelled';
    end if;

  elsif v_m.status = 'booking' then
    if p_now > v_m.booking_deadline then
      update public.matches set status = 'cancelled', cancelled_reason = 'booking_timeout' where id = p_match_id;
      perform public.notify_match(p_match_id, 'match_cancelled', 'Maç iptal edildi', 'Saha rezervasyonu yapılmadı.');
      perform public.request_refunds_for_match(p_match_id, 'booking_timeout');
      update public.participants set status = 'cancelled_refund', cancelled_at = p_now
        where match_id = p_match_id and status in ('held','reserved');
      perform public.log_event(v_m.organizer_id, 'booking_timeout', p_match_id);
      return 'cancelled';
    end if;

  elsif v_m.status = 'confirmed' and p_now > v_m.ends_at then
    select count(*) into v_checked from public.participants where match_id = p_match_id and status = 'checked_in';
    if v_checked >= ceil(v_m.min_players / 2.0) then
      update public.participants set status = 'no_show' where match_id = p_match_id and status = 'reserved';
      update public.matches set status = 'played' where id = p_match_id;
      update public.profiles set matches_played = matches_played + 1
        where id in (select user_id from public.participants where match_id = p_match_id and status = 'checked_in');
      for r in select user_id from public.participants where match_id = p_match_id and status in ('checked_in', 'no_show') loop
        perform public.recompute_reliability(r.user_id);
      end loop;
      perform public.notify_match(p_match_id, 'rate_prompt', 'Maç nasıldı?', 'Takım arkadaşlarını puanla.');
      return 'played';
    else
      update public.matches set status = 'disputed' where id = p_match_id;
      return 'disputed';
    end if;
  end if;

  return v_m.status;
end $$;

-- ---------------------------------------------------------------- hours follow their match
-- A cancelled match frees its future hours (the owner gets them back); a match on posted hours
-- can't be moved (v1: cancel before the fill deadline and book another hour).
create or replace function public.slots_follow_match()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_n int;
begin
  if tg_op = 'UPDATE' and (new.starts_at is distinct from old.starts_at or new.ends_at is distinct from old.ends_at)
     and exists (select 1 from public.pitch_slots where match_id = new.id) then
    raise exception 'booked_hour';
  end if;
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    update public.pitch_slots set match_id = null where match_id = new.id and starts_at > now();
    get diagnostics v_n = row_count;
    if v_n > 0 and new.booked_hour then
      perform public.notify_pitch_owners(new.pitch_id, 'hour_free', 'Saat tekrar boş',
        format('%s · %s yeniden Sahada''da açık.', new.field_label, to_char(new.starts_at at time zone 'Europe/Istanbul', 'DD.MM HH24:MI')));
    end if;
  end if;
  return new;
end $$;
revoke execute on function public.slots_follow_match() from public, anon, authenticated;
create trigger matches_slots_follow before update of status, starts_at, ends_at on public.matches
  for each row execute function public.slots_follow_match();

-- ---------------------------------------------------------------- owner cancels a booked hour
-- 'unavailable' (weather, power cut, broken field): no strikes. 'double_booked' (sold by phone too):
-- a second one within 30 days pauses the Partner badge until an admin switches it back on.
create or replace function public.owner_cancel_booking(p_match_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_m public.matches;
begin
  if p_reason not in ('unavailable', 'double_booked') then raise exception 'invalid_reason'; end if;
  select * into v_m from public.matches where id = p_match_id for update;
  if v_m.id is null or not public.manages_pitch(v_m.pitch_id) then raise exception 'not_owner'; end if;
  if not v_m.booked_hour or v_m.status not in ('open', 'booking', 'confirmed') or v_m.starts_at <= now() then
    raise exception 'not_cancellable';
  end if;
  delete from public.pitch_slots where match_id = p_match_id;
  update public.matches set status = 'cancelled', cancelled_reason = 'pitch_' || p_reason where id = p_match_id;
  perform public.notify_match(p_match_id, 'match_cancelled', 'Maç iptal edildi',
    case p_reason when 'unavailable' then 'Saha bu saatte kullanılamıyor. Kimsenin katılım puanı etkilenmez.'
                  else 'Saha bu saati başka bir gruba vermiş. Kimsenin katılım puanı etkilenmez.' end);
  perform public.request_refunds_for_match(p_match_id, 'pitch_cancel');
  update public.participants set status = 'cancelled_refund', cancelled_at = now()
    where match_id = p_match_id and status in ('held', 'reserved');
  perform public.log_event(auth.uid(), 'pitch_cancel', p_match_id, jsonb_build_object('reason', p_reason, 'pitch_id', v_m.pitch_id));
  if p_reason = 'double_booked' and (select count(*) from public.events e
      where e.type = 'pitch_cancel' and e.payload ->> 'reason' = 'double_booked' and (e.payload ->> 'pitch_id')::uuid = v_m.pitch_id
        and e.created_at > now() - interval '30 days') >= 2 then
    update public.pitches set is_partner = false, updated_at = now() where id = v_m.pitch_id;
    perform public.log_event(auth.uid(), 'partner_paused', null, jsonb_build_object('pitch_id', v_m.pitch_id));
  end if;
end $$;
revoke execute on function public.owner_cancel_booking(uuid, text) from public, anon, authenticated;
grant execute on function public.owner_cancel_booking(uuid, text) to authenticated;

-- ---------------------------------------------------------------- "Geldi" (0056) by the pitch's owners too
create or replace function public.organizer_mark_arrival(p_participant_id uuid, p_arrived boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_p public.participants; v_m public.matches;
begin
  select * into v_p from public.participants where id = p_participant_id;
  select * into v_m from public.matches where id = v_p.match_id;
  if v_m.id is null or (v_m.organizer_id <> auth.uid() and not public.manages_pitch(v_m.pitch_id)) then raise exception 'not_organizer'; end if;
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

-- ---------------------------------------------------------------- owner mode data
-- Bugün / Boş saatler: one week from p_from (Istanbul day). Booked hours carry the organizer's
-- name and phone (KVKK notice says so); other matches at the pitch carry the name only.
create or replace function public.owner_week(p_pitch_id uuid, p_from date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_from timestamptz := (coalesce(p_from, (now() at time zone 'Europe/Istanbul')::date)::timestamp) at time zone 'Europe/Istanbul';
  v_to timestamptz := v_from + interval '7 days';
begin
  if not public.manages_pitch(p_pitch_id) then raise exception 'not_owner'; end if;
  return jsonb_build_object(
    'fields', to_jsonb(public.pitch_field_labels(p_pitch_id)),
    'isPartner', (select is_partner from public.pitches where id = p_pitch_id),
    'lastPriceKurus', (select price_kurus from public.pitch_slots where pitch_id = p_pitch_id order by created_at desc limit 1),
    'slots', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'field', s.field_label, 'startsAt', s.starts_at,
        'endsAt', s.ends_at, 'priceKurus', s.price_kurus, 'matchId', s.match_id) order by s.starts_at, s.field_label)
      from public.pitch_slots s where s.pitch_id = p_pitch_id and s.starts_at >= v_from and s.starts_at < v_to), '[]'),
    'matches', coalesce((select jsonb_agg(public.owner_match_row(m) order by m.starts_at)
      from public.matches m where m.pitch_id = p_pitch_id and m.starts_at >= v_from and m.starts_at < v_to
        and m.status <> 'cancelled'), '[]')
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
  if v_m.id is null or not public.manages_pitch(v_m.pitch_id) then raise exception 'not_owner'; end if;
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
begin
  if not public.manages_pitch(p_pitch_id) then raise exception 'not_owner'; end if;
  return (
    with ms as (select * from public.matches where pitch_id = p_pitch_id and starts_at >= v_from and starts_at < v_to)
    select jsonb_build_object(
      'month', to_char(v_from at time zone 'Europe/Istanbul', 'YYYY-MM'),
      'played', (select count(*) from ms where status = 'played'),
      'players', (select count(*) from public.participants p join ms on ms.id = p.match_id where ms.status = 'played' and p.status = 'checked_in'),
      'bookedPlayed', (select count(*) from ms where status = 'played' and booked_hour),
      'hoursPosted', (select count(*) from public.pitch_slots where pitch_id = p_pitch_id and starts_at >= v_from and starts_at < v_to),
      'hoursBooked', (select count(*) from public.pitch_slots where pitch_id = p_pitch_id and starts_at >= v_from and starts_at < v_to and match_id is not null),
      'cancelled', (select count(*) from ms where status = 'cancelled' and booked_hour))
  );
end $$;
revoke execute on function public.owner_report(uuid, date) from public, anon, authenticated;
grant execute on function public.owner_report(uuid, date) to authenticated;

-- ---------------------------------------------------------------- partners first (0055's search_pitches)
-- Maç kur's pitch list: a partner pitch ranks as if it were 2 km closer, so it leads its district.
create or replace function public.search_pitches(
  p_lat float8, p_lng float8,
  p_q text default null,
  p_partner_only boolean default false,
  p_indoor_only boolean default false,
  p_limit int default 50,
  p_near_km numeric default null
) returns setof jsonb
language sql stable security definer set search_path = public, extensions as $$
  select public.pitch_json(p, p_lat, p_lng)
  from public.pitches p
  join public.profiles caller on caller.id = auth.uid()
  where p.status in ('approved', 'unverified')
    and ((p.city = caller.city and (p_near_km is null or coalesce(trim(p_q), '') <> ''))
         or (p_near_km is not null and public.haversine_m(p_lat, p_lng, p.lat, p.lng) <= p_near_km * 1000))
    and (not p_partner_only or p.is_partner)
    and (not p_indoor_only or p.indoor)
    and (coalesce(trim(p_q), '') = ''
         or lower(p.name) like '%' || lower(trim(p_q)) || '%'
         or lower(coalesce(p.district, '')) like '%' || lower(trim(p_q)) || '%'
         or similarity(lower(p.name), lower(trim(p_q))) > 0.25)
  order by
    case when coalesce(trim(p_q), '') = '' then 0 else -similarity(lower(p.name), lower(trim(p_q))) end,
    public.haversine_m(p_lat, p_lng, p.lat, p.lng) - case when p.is_partner then 2000 else 0 end
  limit least(greatest(p_limit, 1), 200)
$$;
