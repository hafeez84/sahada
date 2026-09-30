-- Sahada 0009_checkin_ratings_crews.sql
-- Phase 6 part A: ratings, reliability, repeat matches, crews. get_checkin_code/check_in/
-- check_in_at/set_cash_collected already exist correctly in 0001_init.sql (SPEC §7.1/§7.2) and
-- are untouched here — this migration only adds what 0001_init.sql's own grants section already
-- listed as TODO (submit_ratings, repeat_match, crews RPCs), plus the reliability recompute that
-- feeds off check-in/cancel/played outcomes.

-- ---------------------------------------------------------------- match_json: include no_show
-- RateMatch needs to render no-show players too (greyed out, matching the original design) —
-- match_json's participants list previously dropped them entirely once run_lifecycle_for_match
-- flips a reserved-but-absent player to no_show at the played transition.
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
        'phone', pt.phone, 'lat', pt.lat, 'lng', pt.lng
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
    'participants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', part.id,
        'person', jsonb_build_object('id', pr.id, 'firstName', pr.first_name, 'lastName', pr.last_name, 'verified', pr.trust <> 'new'),
        'status', part.status, 'isOrganizer', part.is_organizer, 'cashCollected', part.cash_collected
      ) order by part.created_at)
      from public.participants part join public.profiles pr on pr.id = part.user_id
      where part.match_id = p_match.id and part.status in ('held', 'reserved', 'checked_in', 'no_show')
    ), '[]'::jsonb)
  )
$$;

-- ---------------------------------------------------------------- reliability (SPEC §7.5)
-- reliability = checked_in / (checked_in + no_show + cancelled_late) over the caller's last 20
-- qualifying participant rows. On-time cancels (cancelled_refund) name in neither side of that
-- ratio, so they're excluded from "qualifying" entirely rather than counted as neutral. Null
-- (shows "Yeni" client-side) until 3 data points.
create or replace function public.recompute_reliability(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_checked int; v_total int;
begin
  with last20 as (
    select status from public.participants
    where user_id = p_user and status in ('checked_in', 'no_show', 'cancelled_late')
    order by created_at desc limit 20
  )
  select count(*) filter (where status = 'checked_in'), count(*) into v_checked, v_total from last20;

  update public.profiles
    set reliability = case when v_total >= 3 then round(v_checked::numeric / v_total, 3) else null end
    where id = p_user;
end $$;
revoke execute on function public.recompute_reliability(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------- played -> matches_played + reliability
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
      if v_partner then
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

-- ---------------------------------------------------------------- late cancel -> reliability
create or replace function public.cancel_seat(p_participant_id uuid)
returns text  -- 'refund' | 'late_no_refund'
language plpgsql security definer set search_path = public as $$
declare
  v_p public.participants;
  v_m public.matches;
  v_refund boolean;
begin
  select * into v_p from public.participants where id = p_participant_id and user_id = auth.uid() for update;
  if v_p.id is null then raise exception 'not_found'; end if;
  if v_p.is_organizer then raise exception 'organizer_must_cancel_match'; end if;
  if v_p.status not in ('held','reserved') then raise exception 'not_cancellable'; end if;
  select * into v_m from public.matches where id = v_p.match_id;
  if now() >= v_m.starts_at then raise exception 'match_started'; end if;

  v_refund := (v_m.starts_at - now()) >= make_interval(hours => public.cfg_int('free_cancel_hours'));
  update public.participants
    set status = case when v_refund or v_p.status = 'held' then 'cancelled_refund'::participant_status_t
                      else 'cancelled_late'::participant_status_t end,
        cancelled_at = now()
    where id = v_p.id;
  if v_refund then
    update public.payments set status = 'refund_requested', refund_reason = 'player_cancel', updated_at = now()
      where participant_id = v_p.id and status = 'succeeded';
  elsif v_p.status = 'reserved' then
    perform public.recompute_reliability(auth.uid());
  end if;
  perform public.log_event(auth.uid(), case when v_refund then 'cancel' else 'late_cancel' end, v_m.id);
  return case when v_refund then 'refund' else 'late_no_refund' end;
end $$;

-- ---------------------------------------------------------------- ratings (SPEC §7.3)
create or replace function public.submit_ratings(p_match_id uuid, p_ratings jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_m public.matches;
  r jsonb;
  v_ratee uuid;
begin
  select * into v_m from public.matches where id = p_match_id;
  if v_m.id is null then raise exception 'match_not_found'; end if;
  if v_m.status <> 'played' then raise exception 'not_played'; end if;
  if now() > v_m.ends_at + make_interval(hours => public.cfg_int('rating_window_hours')) then
    raise exception 'rating_window_closed';
  end if;
  if not exists (select 1 from public.participants where match_id = p_match_id and user_id = v_user and status = 'checked_in') then
    raise exception 'not_checked_in';
  end if;

  for r in select * from jsonb_array_elements(p_ratings) loop
    v_ratee := (r ->> 'ratee_id')::uuid;
    if not exists (select 1 from public.participants where match_id = p_match_id and user_id = v_ratee) then
      raise exception 'invalid_ratee';
    end if;

    insert into public.ratings (match_id, rater_id, ratee_id, fair_play, showed_up)
      values (p_match_id, v_user, v_ratee, nullif(r ->> 'fair_play', '')::smallint, coalesce((r ->> 'showed_up')::boolean, true))
    on conflict (match_id, rater_id, ratee_id) do update
      set fair_play = excluded.fair_play, showed_up = excluded.showed_up;

    -- "≥2 flags confirms no_show" is evidence for Phase 7's future risk scoring — status itself
    -- is already set by run_lifecycle_for_match's played transition, never re-derived here.
    if (r ->> 'showed_up')::boolean is false then
      perform public.log_event(v_user, 'rate_no_show_flag', p_match_id, jsonb_build_object('ratee_id', v_ratee));
    end if;

    update public.profiles p set fair_play_avg = sub.avg_rating
      from (select round(avg(fair_play), 2) as avg_rating, count(*) as n from public.ratings where ratee_id = v_ratee and fair_play is not null) sub
      where p.id = v_ratee and sub.n >= 3;
  end loop;

  perform public.log_event(v_user, 'submit_ratings', p_match_id);
end $$;
revoke execute on function public.submit_ratings(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.submit_ratings(uuid, jsonb) to authenticated;

-- ---------------------------------------------------------------- repeat match (SPEC §7.4)
create or replace function public.repeat_match(p_match_id uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_prof public.profiles;
  v_old public.matches;
  v_limit int;
  v_open int;
  v_id uuid;
begin
  select * into v_prof from public.profiles where id = v_user;
  if v_prof.id is null or v_prof.deleted_at is not null then raise exception 'profile_required'; end if;
  if v_prof.is_on_hold or v_prof.is_banned then raise exception 'account_on_hold'; end if;

  select * into v_old from public.matches where id = p_match_id and organizer_id = v_user;
  if v_old.id is null then raise exception 'not_organizer'; end if;
  if v_old.status not in ('played', 'confirmed') then raise exception 'not_repeatable'; end if;

  v_limit := case v_prof.trust when 'new' then 1 when 'verified' then 3 else 10 end;
  select count(*) into v_open from public.matches where organizer_id = v_user and status in ('open','booking','confirmed');
  if v_open >= v_limit then raise exception 'organizer_limit_reached'; end if;

  insert into public.matches(organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, women_only, level, join_deadline,
      repeat_of, priority_until)
  values (v_user, v_old.pitch_id, v_old.starts_at + interval '7 days', v_old.ends_at + interval '7 days',
      v_old.format, v_old.capacity, v_old.min_players, v_old.pitch_price_kurus, v_old.seat_price_kurus,
      v_old.service_fee_kurus, v_old.women_only, v_old.level,
      -- same lead time (starts_at - join_deadline) the original match used
      (v_old.starts_at + interval '7 days') - (v_old.starts_at - v_old.join_deadline),
      p_match_id, now() + interval '24 hours')
  returning id into v_id;

  insert into public.participants(match_id, user_id, status, is_organizer) values (v_id, v_user, 'reserved', true);
  perform public.log_event(v_user, 'repeat_match', v_id);
  return v_id;
end $$;
revoke execute on function public.repeat_match(uuid) from public, anon, authenticated;
grant execute on function public.repeat_match(uuid) to authenticated;

-- ---------------------------------------------------------------- crews (SPEC §7.4)
create or replace function public.create_crew_from_match(p_match_id uuid, p_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
  r record;
begin
  if not exists (select 1 from public.participants where match_id = p_match_id and user_id = v_user and status = 'checked_in') then
    raise exception 'not_checked_in';
  end if;

  insert into public.crews(name, owner_id) values (coalesce(nullif(trim(p_name), ''), 'Ekip'), v_user) returning id into v_id;

  for r in select user_id from public.participants where match_id = p_match_id and status = 'checked_in' loop
    insert into public.crew_members(crew_id, user_id, added_by) values (v_id, r.user_id, v_user)
      on conflict (crew_id, user_id) do nothing;
    if r.user_id <> v_user then
      perform public.notify(r.user_id, 'crew_added', 'Ekibe eklendin', 'Bir ekibe eklendin.', jsonb_build_object('crew_id', v_id));
    end if;
  end loop;

  perform public.log_event(v_user, 'create_crew', p_match_id, jsonb_build_object('crew_id', v_id));
  return v_id;
end $$;
revoke execute on function public.create_crew_from_match(uuid, text) from public, anon, authenticated;
grant execute on function public.create_crew_from_match(uuid, text) to authenticated;

create or replace function public.leave_crew(p_crew_id uuid)
returns void language sql security definer set search_path = public as $$
  delete from public.crew_members where crew_id = p_crew_id and user_id = auth.uid()
$$;
revoke execute on function public.leave_crew(uuid) from public, anon, authenticated;
grant execute on function public.leave_crew(uuid) to authenticated;
