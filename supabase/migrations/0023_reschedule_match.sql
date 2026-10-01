-- Organizer moves a match to a new date/time when the pitch turns out to be busy (SPEC §5.5).
-- Players already in are notified; they may leave with a refund until the new join deadline,
-- and doing nothing means they keep their seat at the new time.

alter table public.matches
  add column rescheduled_at timestamptz,
  add column previous_starts_at timestamptz;

-- Did this seat exist before the latest time change, and is the free-leave window still open?
create or replace function public.free_leave_after_reschedule(p_m public.matches, p_p public.participants)
returns boolean language sql stable set search_path = public as $$
  select p_m.rescheduled_at is not null and p_p.created_at < p_m.rescheduled_at
     and not p_p.is_organizer and now() < p_m.join_deadline
$$;
revoke execute on function public.free_leave_after_reschedule(public.matches, public.participants) from public, anon, authenticated;

create or replace function public.reschedule_match(p_match_id uuid, p_starts_at timestamptz)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_m public.matches;
  v_lead interval;
  v_dur interval;
  v_new_deadline timestamptz;
begin
  select * into v_m from public.matches where id = p_match_id for update;
  if v_m.id is null or v_m.organizer_id <> v_user then raise exception 'not_organizer'; end if;
  -- Once confirmed the pitch is booked; a busy pitch is found out while collecting or booking.
  if v_m.status not in ('open', 'booking') then raise exception 'not_reschedulable'; end if;
  if p_starts_at = v_m.starts_at then raise exception 'same_time'; end if;

  v_lead := v_m.starts_at - v_m.join_deadline;
  v_dur := v_m.ends_at - v_m.starts_at;
  -- Same lead time as at creation; in booking the organizer also needs time to call the pitch.
  if p_starts_at < now() + v_lead
     or (v_m.status = 'booking' and p_starts_at < now() + interval '2 hours') then
    raise exception 'starts_too_soon';
  end if;

  if v_m.owner_hosted then
    if exists (select 1 from public.matches
        where id <> v_m.id and pitch_id = v_m.pitch_id and field_label = v_m.field_label and owner_hosted
          and status in ('open', 'booking', 'confirmed')
          and tstzrange(starts_at, ends_at) && tstzrange(p_starts_at, p_starts_at + v_dur)) then
      raise exception 'field_time_conflict';
    end if;
  elsif exists (select 1 from public.matches
      where id <> v_m.id and organizer_id = v_user and status in ('open', 'booking', 'confirmed')
        and tstzrange(starts_at, ends_at) && tstzrange(p_starts_at, p_starts_at + v_dur)) then
    raise exception 'organizer_time_conflict';
  end if;

  v_new_deadline := p_starts_at - v_lead;
  update public.matches set
    starts_at = p_starts_at,
    ends_at = p_starts_at + v_dur,
    join_deadline = v_new_deadline,
    booking_deadline = case when status = 'booking'
      then least(now() + make_interval(mins => public.cfg_int('booking_window_minutes')), p_starts_at - interval '60 minutes')
      else booking_deadline end,
    previous_starts_at = v_m.starts_at,
    rescheduled_at = now()
  where id = v_m.id;

  insert into public.notifications(user_id, type, title, body, data)
  select p.user_id, 'match_rescheduled', 'Maç saati değişti',
    format('%s · yeni saat %s. Uymuyorsa ücretsiz ayrılabilirsin (son: %s). Ayrılmazsan yerin yeni saatte de senin.',
      pt.name,
      to_char(p_starts_at at time zone 'Europe/Istanbul', 'DD.MM HH24:MI'),
      to_char(v_new_deadline at time zone 'Europe/Istanbul', 'DD.MM HH24:MI')),
    jsonb_build_object('match_id', v_m.id, 'previous_starts_at', v_m.starts_at)
  from public.participants p join public.pitches pt on pt.id = v_m.pitch_id
  where p.match_id = v_m.id and not p.is_organizer and p.status in ('held', 'reserved');

  perform public.log_event(v_user, 'reschedule_match', v_m.id,
    jsonb_build_object('from', v_m.starts_at, 'to', p_starts_at));
end $$;
revoke execute on function public.reschedule_match(uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.reschedule_match(uuid, timestamptz) to authenticated;

-- Leaving: the usual 24 h rule, or free after a time change the player didn't agree to.
create or replace function public.preview_cancel(p_participant_id uuid)
returns table (refundable boolean, amount_kurus int, hours_left numeric)
language sql stable security definer set search_path = public as $$
  select (m.starts_at - now()) >= make_interval(hours => public.cfg_int('free_cancel_hours'))
           or public.free_leave_after_reschedule(m, p),
         coalesce((select pay.amount_kurus from public.payments pay where pay.participant_id = p.id and pay.status = 'succeeded' limit 1), 0),
         round(extract(epoch from (m.starts_at - now())) / 3600, 1)
  from public.participants p join public.matches m on m.id = p.match_id
  where p.id = p_participant_id and p.user_id = auth.uid()
$$;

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

  v_refund := (v_m.starts_at - now()) >= make_interval(hours => public.cfg_int('free_cancel_hours'))
              or public.free_leave_after_reschedule(v_m, v_p);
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

-- match_json (0021) + the time change and whether the caller may still leave for free.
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
