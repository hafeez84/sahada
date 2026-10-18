-- Reschedule push says "cezasız" (no penalty) instead of "ücretsiz": the app no longer talks about being free (2026-10-19).
-- reschedule_match as in 0023, only the notification text changes.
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
    format('%s · yeni saat %s. Uymuyorsa cezasız ayrılabilirsin (son: %s). Ayrılmazsan yerin yeni saatte de senin.',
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
