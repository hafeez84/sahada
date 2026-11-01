-- 0072 (2026-11-01): renamed fields keep their matches, cancel reasons are kept, a crew hears about
-- its match.

-- update_owned_pitch (0020) + a renamed field (same place in the list, new name) carries its upcoming
-- matches and booked hours along, so the per-field clash check still sees them; a field that goes away
-- while it has upcoming matches is refused (field_in_use).
create or replace function public.update_owned_pitch(p_pitch_id uuid, p_phone text, p_pitch_count int,
  p_field_labels text[], p_indoor boolean, p_address text default null)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_old text[] := public.pitch_field_labels(p_pitch_id);
  v_new text[];
begin
  if not exists (select 1 from public.pitch_owners where pitch_id = p_pitch_id and user_id = auth.uid() and status = 'verified') then
    raise exception 'not_owner';
  end if;
  if p_phone is not null and p_phone !~ '^\+90[0-9]{10}$' then raise exception 'invalid_phone'; end if;
  if p_pitch_count not between 1 and 20 then raise exception 'invalid_pitch_count'; end if;
  if coalesce(array_length(p_field_labels, 1), 0) not in (0, p_pitch_count)
     or exists (select 1 from unnest(p_field_labels) l where char_length(trim(l)) not between 1 and 20)
     or (select count(distinct lower(trim(l))) from unnest(p_field_labels) l) <> coalesce(array_length(p_field_labels, 1), 0) then
    raise exception 'invalid_field_labels';
  end if;
  update public.pitches set
    phone = p_phone, phone_source = case when p_phone is null then null else 'owner' end,
    phone_verified_at = case when p_phone is null then null else now() end,
    pitch_count = p_pitch_count, field_labels = (select coalesce(array_agg(trim(l)), '{}') from unnest(p_field_labels) l),
    indoor = p_indoor, address = coalesce(nullif(trim(p_address), ''), address), updated_at = now()
  where id = p_pitch_id;

  v_new := public.pitch_field_labels(p_pitch_id);
  for i in 1 .. coalesce(cardinality(v_old), 0) loop
    continue when v_old[i] = any(v_new);
    if i <= cardinality(v_new) and not (v_new[i] = any(v_old)) then
      update public.matches set field_label = v_new[i]
       where pitch_id = p_pitch_id and field_label = v_old[i] and starts_at > now()
         and status in ('draft', 'open', 'booking', 'confirmed');
      update public.pitch_slots set field_label = v_new[i]
       where pitch_id = p_pitch_id and field_label = v_old[i] and starts_at > now();
    elsif exists (select 1 from public.matches where pitch_id = p_pitch_id and field_label = v_old[i] and starts_at > now()
                   and status in ('draft', 'open', 'booking', 'confirmed')) then
      raise exception 'field_in_use';
    end if;
  end loop;
end $$;
revoke execute on function public.update_owned_pitch(uuid, text, int, text[], boolean, text) from public, anon, authenticated;
grant execute on function public.update_owned_pitch(uuid, text, int, text[], boolean, text) to authenticated;

-- "Neden?" on leaving a seat (optional): kept as an event for the team, never shown to others.
create or replace function public.log_cancel_reason(p_match_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_reason not in ('plans', 'injury', 'other_match', 'other') then raise exception 'invalid_reason'; end if;
  if not exists (select 1 from public.participants where match_id = p_match_id and user_id = auth.uid()
                   and status in ('cancelled_refund', 'cancelled_late')) then
    raise exception 'not_cancelled';
  end if;
  if exists (select 1 from public.events where user_id = auth.uid() and match_id = p_match_id and type = 'cancel_reason') then return; end if;
  perform public.log_event(auth.uid(), 'cancel_reason', p_match_id, jsonb_build_object('reason', p_reason));
end $$;
revoke execute on function public.log_cancel_reason(uuid, text) from public, anon, authenticated;
grant execute on function public.log_cancel_reason(uuid, text) to authenticated;

-- "Bu ekiple maç kur": the organizer's new match goes to everyone else in that crew (once per match),
-- the same people rules as fav_match (women-only, blocks, already in). Returns how many were told.
create or replace function public.invite_crew(p_match_id uuid, p_crew_id uuid)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_m public.matches;
  v_n int;
begin
  select * into v_m from public.matches where id = p_match_id;
  if v_m.id is null or v_m.organizer_id <> auth.uid() then raise exception 'not_organizer'; end if;
  if v_m.status not in ('open', 'booking', 'confirmed') or v_m.starts_at <= now() then raise exception 'match_not_open'; end if;
  if not exists (select 1 from public.crew_members where crew_id = p_crew_id and user_id = auth.uid())
     and not exists (select 1 from public.crews where id = p_crew_id and owner_id = auth.uid()) then
    raise exception 'not_crew_member';
  end if;
  insert into public.notifications (user_id, type, title, body, data)
  select cm.user_id, 'crew_match', format('%s maç kurdu', (select first_name from public.profiles where id = auth.uid())),
    format('%s · %s · %s', c.name, pt.name, to_char(v_m.starts_at at time zone 'Europe/Istanbul', 'DD.MM HH24:MI')),
    jsonb_build_object('match_id', v_m.id)
  from public.crew_members cm
  join public.crews c on c.id = cm.crew_id
  join public.profiles pr on pr.id = cm.user_id and pr.deleted_at is null
  join public.pitches pt on pt.id = v_m.pitch_id
  where cm.crew_id = p_crew_id and cm.user_id <> auth.uid()
    and (not v_m.women_only or pr.gender = 'female')
    and not exists (select 1 from public.participants p where p.match_id = v_m.id and p.user_id = cm.user_id
                     and p.status in ('held', 'reserved', 'checked_in'))
    and not exists (select 1 from public.blocks b
      where (b.blocker_id = cm.user_id and b.blocked_id = auth.uid()) or (b.blocker_id = auth.uid() and b.blocked_id = cm.user_id))
    and not exists (select 1 from public.notifications n
      where n.user_id = cm.user_id and n.type = 'crew_match' and n.data ->> 'match_id' = v_m.id::text);
  get diagnostics v_n = row_count;
  return v_n;
end $$;
revoke execute on function public.invite_crew(uuid, uuid) from public, anon, authenticated;
grant execute on function public.invite_crew(uuid, uuid) to authenticated;

-- Sign-in codes are checked by the verify-otp edge function now: only it counts wrong codes, so a client
-- can neither skip the lockout nor lock someone else's number by reporting failures for it.
revoke execute on function public.otp_record_failure(text) from public, anon, authenticated;
grant execute on function public.otp_record_failure(text) to service_role;
grant execute on function public.otp_lockout_seconds(text) to service_role;
