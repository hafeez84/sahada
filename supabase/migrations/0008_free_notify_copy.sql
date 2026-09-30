-- Sahada 0008_free_notify_copy.sql
-- 0006_free_reserve.sql made reservations free, but these three notify_match() bodies (from
-- 0001_init.sql) still promised a service-fee refund that can no longer happen. Fixing now
-- because Phase 5 part A wires the Notifications screen to real rows — about to surface this
-- stale text on screen, not introducing a new issue.

create or replace function public.run_lifecycle_for_match(p_match_id uuid, p_now timestamptz default now())
returns match_status_t
language plpgsql security definer set search_path = public as $$
declare
  v_m public.matches;
  v_partner boolean;
  v_conf int;
  v_checked int;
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
      perform public.notify_match(p_match_id, 'rate_prompt', 'Maç nasıldı?', 'Takım arkadaşlarını puanla.');
      return 'played';
    else
      update public.matches set status = 'disputed' where id = p_match_id;
      return 'disputed';
    end if;
  end if;

  return v_m.status;
end $$;

create or replace function public.organizer_cancel_match(p_match_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_m public.matches;
begin
  select * into v_m from public.matches where id = p_match_id and organizer_id = auth.uid() for update;
  if v_m.id is null then raise exception 'not_organizer'; end if;
  if v_m.status not in ('open','booking','confirmed') then raise exception 'not_cancellable'; end if;
  update public.matches set status = 'cancelled', cancelled_reason = coalesce(p_reason, 'organizer_cancel') where id = p_match_id;
  perform public.notify_match(p_match_id, 'match_cancelled', 'Maç iptal edildi', 'Organizatör maçı iptal etti.');
  perform public.request_refunds_for_match(p_match_id, 'organizer_cancel');
  update public.participants set status = 'cancelled_refund', cancelled_at = now()
    where match_id = p_match_id and status in ('held','reserved');
  perform public.log_event(auth.uid(), case when v_m.status = 'confirmed' then 'organizer_cancel_confirmed' else 'organizer_cancel' end, p_match_id);
end $$;

revoke execute on function public.run_lifecycle_for_match(uuid, timestamptz) from public, anon, authenticated;
revoke execute on function public.organizer_cancel_match(uuid, text) from public, anon, authenticated;
grant execute on function public.organizer_cancel_match(uuid, text) to authenticated;
