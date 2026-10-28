-- 10n follow-ups. Owners can no longer see or close posted hours, so an old free one must not block an
-- owner's match on that field and hour (assert_owner_slot's 'slot_posted'): free future hours are removed,
-- booked ones (match_id set) stay with their matches. And the owner who opened a match can cancel it
-- (owner_match_row's "mine").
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

-- owner_match_row (0068) + 'mine': the owner who opened an owner-hosted match may cancel it from the
-- owner match screen (organizer_cancel_match checks the organizer).
create or replace function public.owner_match_row(m public.matches)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', m.id, 'startsAt', m.starts_at, 'endsAt', m.ends_at, 'field', m.field_label,
    'status', m.status, 'format', m.format, 'capacity', m.capacity, 'minPlayers', m.min_players,
    'ownerHosted', m.owner_hosted, 'bookedHour', m.booked_hour, 'kadroBende', m.kadro_bende, 'fillBy', m.fill_by,
    'seats', public.seats_confirmed(m.id), 'pitchPriceKurus', m.pitch_price_kurus, 'seatPriceKurus', m.seat_price_kurus,
    'mine', m.organizer_id = auth.uid(),
    'checkedIn', (select count(*) from public.participants p where p.match_id = m.id and p.status = 'checked_in'),
    'organizer', case when m.owner_hosted then null else (select jsonb_build_object('id', o.id,
        'name', o.first_name || ' ' || left(o.last_name, 1) || '.',
        'phone', case when m.booked_hour then (select '+' || ltrim(u.phone, '+') from auth.users u where u.id = o.id) end,
        'attendancePct', round(o.reliability * 100)::int)
      from public.profiles o where o.id = m.organizer_id) end)
$$;
revoke execute on function public.owner_match_row(public.matches) from public, anon, authenticated;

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
