-- Organizer limits, replacing the trust-tier limits (new 1 / verified 3 / trusted 10):
-- every organizer may hold up to 10 open/booking/confirmed matches, but never two whose times overlap.
create or replace function public.assert_organizer_slot(p_user uuid, p_starts timestamptz, p_ends timestamptz)
returns void language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.matches
      where organizer_id = p_user and status in ('open','booking','confirmed')) >= 10 then
    raise exception 'organizer_limit_reached';
  end if;
  if exists (select 1 from public.matches
      where organizer_id = p_user and status in ('open','booking','confirmed')
        and tstzrange(starts_at, ends_at) && tstzrange(p_starts, p_ends)) then
    raise exception 'organizer_time_conflict';
  end if;
end $$;
revoke execute on function public.assert_organizer_slot(uuid, timestamptz, timestamptz) from public, anon, authenticated;

create or replace function public.create_match(
  p_pitch_id uuid,
  p_starts_at timestamptz,
  p_format match_format_t,
  p_pitch_price_kurus int,
  p_duration_minutes int default 60,
  p_min_players int default null,
  p_deadline_hours int default 3,
  p_women_only boolean default false,
  p_level level_t default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_prof public.profiles;
  v_cap int := case p_format when '5v5' then 10 when '6v6' then 12 when '7v7' then 14 else 16 end;
  v_seat int;
  v_id uuid;
begin
  select * into v_prof from public.profiles where id = v_user;
  if v_prof.id is null or v_prof.deleted_at is not null then raise exception 'profile_required'; end if;
  if v_prof.is_on_hold or v_prof.is_banned then raise exception 'account_on_hold'; end if;
  if p_deadline_hours not in (1,3,6,24) then raise exception 'invalid_deadline'; end if;
  if p_starts_at < now() + make_interval(hours => p_deadline_hours) then raise exception 'starts_too_soon'; end if;
  if p_women_only and v_prof.gender <> 'female' then raise exception 'women_only_organizer'; end if;
  if not exists (select 1 from public.pitches where id = p_pitch_id and (status = 'approved' or created_by = v_user)) then
    raise exception 'pitch_not_available';
  end if;

  perform public.assert_organizer_slot(v_user, p_starts_at, p_starts_at + make_interval(mins => p_duration_minutes));

  -- seat price: ceil(pitch/capacity) rounded UP to the next 5 ₺ (500 kuruş)
  v_seat := (ceil(ceil(p_pitch_price_kurus::numeric / v_cap) / 500) * 500)::int;

  insert into public.matches(organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, women_only, level, join_deadline)
  values (v_user, p_pitch_id, p_starts_at, p_starts_at + make_interval(mins => p_duration_minutes), p_format, v_cap,
      coalesce(p_min_players, v_cap - 2), p_pitch_price_kurus, v_seat, public.cfg_int('service_fee_kurus'),
      p_women_only, p_level, p_starts_at - make_interval(hours => p_deadline_hours))
  returning id into v_id;

  -- organizer's own seat: reserved, no service fee
  insert into public.participants(match_id, user_id, status, is_organizer) values (v_id, v_user, 'reserved', true);

  if v_prof.created_at > now() - interval '24 hours' then
    perform public.log_event(v_user, 'create_match_new_account', v_id);
  end if;
  perform public.log_event(v_user, 'create_match', v_id);
  return v_id;
end $$;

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

  perform public.assert_organizer_slot(v_user, v_old.starts_at + interval '7 days', v_old.ends_at + interval '7 days');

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
