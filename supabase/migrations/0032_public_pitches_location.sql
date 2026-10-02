-- "Halka açık saha": free public pitches (parks, municipal fields) that anyone can add. They have
-- no phone to verify and nobody to call, so matches there are free and confirm without the
-- booking step (like partner pitches). Adding a pitch also takes a full address and the location
-- the user pinned on the map (instead of only where they stand). Reviewers see all of it.

alter table public.pitches add column is_public boolean not null default false;

create or replace function public.pitch_json(p public.pitches, p_lat float8, p_lng float8)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'name', p.name, 'city', p.city, 'district', p.district, 'address', p.address,
    'indoor', p.indoor, 'isPartner', p.is_partner, 'isPublic', p.is_public, 'pitchCount', p.pitch_count,
    'phone', p.phone, 'phoneVerified', p.phone_verified_at is not null or p.phone_source = 'owner',
    'lat', p.lat, 'lng', p.lng,
    'distanceKm', round((public.haversine_m(p_lat, p_lng, p.lat, p.lng) / 1000.0)::numeric, 1),
    'verified', p.status = 'approved' or p.verified_at is not null,
    'pending', p.status = 'pending',
    'ratingAvg', p.rating_avg, 'ratingCount', p.rating_count,
    'fieldLabels', to_jsonb(p.field_labels),
    'iOwn', exists (select 1 from public.pitch_owners o where o.pitch_id = p.id and o.user_id = auth.uid() and o.status = 'verified'),
    'claimPending', exists (select 1 from public.pitch_owners o where o.pitch_id = p.id and o.user_id = auth.uid() and o.status = 'pending')
  )
$$;

-- match_json (0023) + isPublic / address on the pitch.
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
    'rescheduledAt', p_match.rescheduled_at, 'previousStartsAt', p_match.previous_starts_at,
    'canLeaveFree', exists (select 1 from public.participants me
      where me.match_id = p_match.id and me.user_id = auth.uid() and me.status in ('held', 'reserved')
        and public.free_leave_after_reschedule(p_match, me)),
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

-- run_lifecycle_for_match (0021): public pitches confirm at the threshold like partner pitches.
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

  select is_partner or is_public into v_partner from public.pitches where id = v_m.pitch_id;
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

-- create_match (0031): a public pitch is always free.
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
  if not exists (select 1 from public.pitches where id = p_pitch_id and status in ('approved', 'unverified')) then
    raise exception 'pitch_not_available';
  end if;
  if exists (select 1 from public.pitches where id = p_pitch_id and is_public) then p_pitch_price_kurus := 0; end if;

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

-- add_pitch (0024) + full address, the pinned location, and public pitches. A phone is required
-- (and must be SMS-verified) unless the pitch is public; a public pitch may still give one.
drop function public.add_pitch(text, text, text, boolean, float8, float8);
create or replace function public.add_pitch(p_name text, p_district text, p_address text, p_phone text,
  p_indoor boolean, p_is_public boolean, p_lat float8, p_lng float8)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_city text;
  v_otp uuid;
  v_id uuid;
  v_phone text := nullif(trim(coalesce(p_phone, '')), '');
begin
  select city into v_city from public.profiles where id = v_user and deleted_at is null;
  if v_city is null then raise exception 'profile_required'; end if;
  if length(trim(coalesce(p_name, ''))) < 3 then raise exception 'invalid_name'; end if;
  if p_lat is null or p_lng is null or p_lat not between 35 and 43 or p_lng not between 25 and 45 then
    raise exception 'location_required';  -- Türkiye's bounding box
  end if;
  if v_phone is null and not coalesce(p_is_public, false) then raise exception 'invalid_phone'; end if;

  if v_phone is not null then
    if v_phone !~ '^\+90[0-9]{10}$' then raise exception 'invalid_phone'; end if;
    select id into v_otp from public.phone_otps
      where user_id = v_user and phone = v_phone and used_at is null and verified_at > now() - interval '30 minutes'
      order by verified_at desc limit 1 for update;
    if v_otp is null then raise exception 'phone_not_verified'; end if;
    update public.phone_otps set used_at = now() where id = v_otp;
  end if;

  insert into public.pitches (name, district, address, phone, phone_source, phone_verified_at, indoor, is_public,
                              city, lat, lng, created_by, status)
  values (trim(p_name), nullif(trim(coalesce(p_district, '')), ''), nullif(trim(coalesce(p_address, '')), ''),
          v_phone, case when v_phone is null then null else 'user' end, case when v_phone is null then null else now() end,
          coalesce(p_indoor, false), coalesce(p_is_public, false), v_city, p_lat, p_lng, v_user, 'pending')
  returning id into v_id;
  perform public.log_event(v_user, 'add_pitch', null, jsonb_build_object('pitch_id', v_id));
  return v_id;
end $$;
revoke execute on function public.add_pitch(text, text, text, text, boolean, boolean, float8, float8) from public, anon, authenticated;
grant execute on function public.add_pitch(text, text, text, text, boolean, boolean, float8, float8) to authenticated;

-- admin_queue (0030) + address, indoor and public flag for reviewing added pitches.
create or replace function public.admin_queue()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return jsonb_build_object(
    'pitches', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'city', p.city, 'district', p.district, 'phone', p.phone,
        'phoneVerified', p.phone_verified_at is not null,
        'address', p.address, 'indoor', p.indoor, 'isPublic', p.is_public,
        'lat', p.lat, 'lng', p.lng, 'createdAt', p.created_at,
        'by', (select first_name || ' ' || left(last_name, 1) || '.' from public.profiles where id = p.created_by),
        'byPhone', (select u.phone from auth.users u where u.id = p.created_by),
        'nearby', (select count(*) from public.pitches q where q.id <> p.id and q.status in ('approved', 'unverified')
                    and public.haversine_m(p.lat, p.lng, q.lat, q.lng) <= 150))
      order by p.created_at) from public.pitches p where p.status = 'pending'), '[]'),
    'claims', coalesce((select jsonb_agg(jsonb_build_object(
        'pitchId', p.id, 'pitchName', p.name, 'city', p.city, 'pitchPhone', p.phone,
        'userId', o.user_id, 'note', o.note, 'createdAt', o.created_at,
        'user', (select first_name || ' ' || last_name from public.profiles where id = o.user_id),
        'userPhone', (select u.phone from auth.users u where u.id = o.user_id))
      order by o.created_at) from public.pitch_owners o join public.pitches p on p.id = o.pitch_id where o.status = 'pending'), '[]'),
    'reports', coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'pitchId', p.id, 'pitchName', p.name, 'city', p.city, 'reason', r.reason,
        'details', r.details, 'createdAt', r.created_at,
        'count', (select count(*) from public.pitch_reports r2 where r2.pitch_id = p.id and r2.status = 'open'))
      order by r.created_at) from public.pitch_reports r join public.pitches p on p.id = r.pitch_id where r.status = 'open'), '[]'),
    'userReports', coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'reason', r.reason, 'details', r.details, 'matchId', r.match_id, 'createdAt', r.created_at,
        'reportedId', r.reported_id,
        'reported', (select first_name || ' ' || last_name from public.profiles where id = r.reported_id),
        'reportedPhone', (select u.phone from auth.users u where u.id = r.reported_id),
        'reporter', (select first_name || ' ' || last_name from public.profiles where id = r.reporter_id),
        'count', (select count(*) from public.reports r2 where r2.reported_id = r.reported_id and r2.status = 'open'))
      order by r.created_at) from public.reports r where r.status = 'open'), '[]'),
    'accounts', coalesce((select jsonb_agg(jsonb_build_object(
        'userId', p.id, 'name', p.first_name || ' ' || p.last_name, 'banned', p.is_banned,
        'phone', (select u.phone from auth.users u where u.id = p.id),
        'score', coalesce(rs.score, 0), 'reasons', coalesce(rs.reasons, '[]'), 'updatedAt', rs.updated_at)
      order by rs.score desc nulls last) from public.profiles p left join public.risk_scores rs on rs.user_id = p.id
      where (p.is_on_hold or p.is_banned) and p.deleted_at is null), '[]')
  );
end $$;
