-- Phase 9F: owners create matches at their own pitch without taking a seat.

alter table public.matches add column owner_hosted boolean not null default false;

-- Free pitches (parks, municipal fields): a match can have no pitch fee at all.
alter table public.matches drop constraint matches_pitch_price_kurus_check;
alter table public.matches add constraint matches_pitch_price_kurus_check check (pitch_price_kurus >= 0);

/** The field to book: the pitch's own labels, or "Saha 1…N". Errors for non-owners and unknown fields. */
create or replace function public.resolve_field_label(p_pitch_id uuid, p_user uuid, p_label text)
returns text language plpgsql stable security definer set search_path = public as $$
declare v_p public.pitches; v_labels text[];
begin
  if not exists (select 1 from public.pitch_owners where pitch_id = p_pitch_id and user_id = p_user and status = 'verified') then
    raise exception 'not_owner';
  end if;
  select * into v_p from public.pitches where id = p_pitch_id;
  v_labels := case when coalesce(array_length(v_p.field_labels, 1), 0) > 0 then v_p.field_labels
                   else (select array_agg('Saha ' || i) from generate_series(1, v_p.pitch_count) i) end;
  if p_label is null then
    if array_length(v_labels, 1) = 1 then return v_labels[1]; end if;
    raise exception 'field_required';
  end if;
  if not (p_label = any(v_labels)) then raise exception 'invalid_field'; end if;
  return p_label;
end $$;
revoke execute on function public.resolve_field_label(uuid, uuid, text) from public, anon, authenticated;

-- Owners: one match per field per time slot; open-match cap scales with the fields they run.
create or replace function public.assert_owner_slot(p_user uuid, p_pitch_id uuid, p_field text, p_starts timestamptz, p_ends timestamptz)
returns void language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.matches
      where organizer_id = p_user and pitch_id = p_pitch_id and owner_hosted and status in ('open', 'booking', 'confirmed'))
     >= 10 * (select pitch_count from public.pitches where id = p_pitch_id) then
    raise exception 'organizer_limit_reached';
  end if;
  if exists (select 1 from public.matches
      where pitch_id = p_pitch_id and field_label = p_field and owner_hosted and status in ('open', 'booking', 'confirmed')
        and tstzrange(starts_at, ends_at) && tstzrange(p_starts, p_ends)) then
    raise exception 'field_time_conflict';
  end if;
end $$;
revoke execute on function public.assert_owner_slot(uuid, uuid, text, timestamptz, timestamptz) from public, anon, authenticated;

drop function public.create_match(uuid, timestamptz, match_format_t, int, int, int, int, boolean, level_t);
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
  p_field_label text default null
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
  if p_starts_at < now() + make_interval(hours => p_deadline_hours) then raise exception 'starts_too_soon'; end if;
  if p_women_only and v_prof.gender <> 'female' and not p_as_owner then raise exception 'women_only_organizer'; end if;
  if not exists (select 1 from public.pitches where id = p_pitch_id and (status in ('approved', 'unverified') or created_by = v_user)) then
    raise exception 'pitch_not_available';
  end if;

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
      owner_hosted, field_label)
  values (v_user, p_pitch_id, p_starts_at, p_starts_at + make_interval(mins => p_duration_minutes), p_format, v_cap,
      coalesce(p_min_players, v_cap - 2), p_pitch_price_kurus, v_seat, public.cfg_int('service_fee_kurus'),
      p_women_only, p_level, p_starts_at - make_interval(hours => p_deadline_hours),
      p_as_owner, v_field)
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
revoke execute on function public.create_match(uuid, timestamptz, match_format_t, int, int, int, int, boolean, level_t, boolean, text) from public, anon, authenticated;
grant execute on function public.create_match(uuid, timestamptz, match_format_t, int, int, int, int, boolean, level_t, boolean, text) to authenticated;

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
      repeat_of, priority_until, owner_hosted, field_label)
  values (v_user, v_old.pitch_id, v_old.starts_at + interval '7 days', v_old.ends_at + interval '7 days',
      v_old.format, v_old.capacity, v_old.min_players, v_old.pitch_price_kurus, v_old.seat_price_kurus,
      v_old.service_fee_kurus, v_old.women_only, v_old.level,
      -- same lead time (starts_at - join_deadline) the original match used
      (v_old.starts_at + interval '7 days') - (v_old.starts_at - v_old.join_deadline),
      p_match_id, now() + interval '24 hours', v_old.owner_hosted, v_old.field_label)
  returning id into v_id;

  if not v_old.owner_hosted then
    insert into public.participants(match_id, user_id, status, is_organizer) values (v_id, v_user, 'reserved', true);
  end if;
  perform public.log_event(v_user, 'repeat_match', v_id);
  return v_id;
end $$;

create or replace function public.run_lifecycle_for_match(p_match_id uuid, p_now timestamptz default now())
returns match_status_t
language plpgsql security definer set search_path = public as $$
declare
  v_m public.matches;
  v_partner boolean;
  v_conf int;
  v_checked int;
  r record;
begin
  select * into v_m from public.matches where id = p_match_id for update;
  if v_m.id is null then return null; end if;

  update public.participants set status = 'expired'
    where match_id = p_match_id and status = 'held' and hold_expires_at < p_now;

  select is_partner into v_partner from public.pitches where id = v_m.pitch_id;
  v_conf := public.seats_confirmed(p_match_id);

  if v_m.status = 'open' then
    if v_conf >= v_m.min_players then
      -- Partner pitches and owners hosting at their own pitch need no booking step.
      if v_partner or v_m.owner_hosted then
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
    elsif p_now > v_m.join_deadline then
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
        'ratingAvg', pt.rating_avg, 'ratingCount', pt.rating_count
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
    'participants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', part.id,
        'person', jsonb_build_object('id', pr.id, 'firstName', pr.first_name, 'lastName', pr.last_name, 'verified', pr.trust <> 'new'),
        'status', part.status, 'isOrganizer', part.is_organizer, 'cashCollected', part.cash_collected
      ) order by part.is_organizer desc, part.created_at, part.id)
      from public.participants part join public.profiles pr on pr.id = part.user_id
      where part.match_id = p_match.id and part.status in ('held', 'reserved', 'checked_in', 'no_show')
    ), '[]'::jsonb)
  )
$$;
