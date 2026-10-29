-- 10n follow-ups. Owners can no longer see or close posted hours, so an old free one must not block an
-- owner's match on that field and hour (assert_owner_slot's 'slot_posted'): free future hours are removed,
-- booked ones (match_id set) stay with their matches. And any owner of the pitch can cancel a match
-- the pitch hosts.
delete from public.pitch_slots where match_id is null and starts_at > now();

-- assert_owner_slot (0066) without the posted-hour check.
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
end $$;
revoke execute on function public.assert_owner_slot(uuid, uuid, text, timestamptz, timestamptz, uuid[]) from public, anon, authenticated;

-- organizer_cancel_match (0008): every verified owner of the pitch can cancel an owner-hosted match there,
-- not only the one who opened it (co-owners run the pitch's matches together).
create or replace function public.organizer_cancel_match(p_match_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_m public.matches;
begin
  select * into v_m from public.matches where id = p_match_id for update;
  if v_m.id is null or not (v_m.organizer_id = auth.uid() or (v_m.owner_hosted and public.manages_pitch(v_m.pitch_id))) then
    raise exception 'not_organizer';
  end if;
  if v_m.status not in ('open','booking','confirmed') then raise exception 'not_cancellable'; end if;
  update public.matches set status = 'cancelled', cancelled_reason = coalesce(p_reason, 'organizer_cancel') where id = p_match_id;
  perform public.notify_match(p_match_id, 'match_cancelled', 'Maç iptal edildi',
    case when v_m.owner_hosted then 'Saha maçı iptal etti.' else 'Organizatör maçı iptal etti.' end);
  perform public.request_refunds_for_match(p_match_id, 'organizer_cancel');
  update public.participants set status = 'cancelled_refund', cancelled_at = now()
    where match_id = p_match_id and status in ('held','reserved');
  perform public.log_event(auth.uid(), case when v_m.status = 'confirmed' then 'organizer_cancel_confirmed' else 'organizer_cancel' end, p_match_id);
end $$;
revoke execute on function public.organizer_cancel_match(uuid, text) from public, anon, authenticated;
grant execute on function public.organizer_cancel_match(uuid, text) to authenticated;

-- The owner who hosts a match (no seat, so notify_match skips them) hears when it is confirmed and when it
-- doesn't fill. Opens the owner match screen (app: owner_match_confirmed / owner_match_unfilled).
create or replace function public.owner_match_push()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_when text := to_char(new.starts_at at time zone 'Europe/Istanbul', 'DD.MM HH24:MI') || coalesce(' · ' || new.field_label, '');
begin
  if not new.owner_hosted or new.status is not distinct from old.status then return new; end if;
  if new.status = 'confirmed' then
    perform public.notify(new.organizer_id, 'owner_match_confirmed', 'Maçın kesinleşti',
      v_when || ' · ' || public.seats_confirmed(new.id) || ' oyuncu geliyor.', jsonb_build_object('match_id', new.id));
  elsif new.status = 'cancelled' and new.cancelled_reason = 'not_filled' then
    perform public.notify(new.organizer_id, 'owner_match_unfilled', 'Maçın dolmadı',
      v_when || ' maçı yeterli oyuncuya ulaşmadı, iptal oldu.', jsonb_build_object('match_id', new.id));
  end if;
  return new;
end $$;
revoke execute on function public.owner_match_push() from public, anon, authenticated;
drop trigger if exists matches_owner_push on public.matches;
create trigger matches_owner_push after update of status on public.matches
  for each row execute function public.owner_match_push();
