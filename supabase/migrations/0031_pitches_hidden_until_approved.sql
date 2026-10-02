-- Added pitches stay hidden from everyone — including the person who added them — until an admin
-- approves them; rejected (or hidden-after-report) pitches stay hidden for good. Before this,
-- the creator could see, pick and create matches on their own pending/rejected pitch (SPEC §4).

drop policy pitches_read on public.pitches;
create policy pitches_read on public.pitches for select to authenticated
  using (status in ('approved', 'unverified'));


create or replace function public.search_pitches(
  p_lat float8, p_lng float8,
  p_q text default null,
  p_partner_only boolean default false,
  p_indoor_only boolean default false,
  p_limit int default 50
) returns setof jsonb
language sql stable security definer set search_path = public, extensions as $$
  select public.pitch_json(p, p_lat, p_lng)
  from public.pitches p
  join public.profiles caller on caller.id = auth.uid()
  where p.status in ('approved', 'unverified')
    and p.city = caller.city
    and (not p_partner_only or p.is_partner)
    and (not p_indoor_only or p.indoor)
    and (coalesce(trim(p_q), '') = ''
         or lower(p.name) like '%' || lower(trim(p_q)) || '%'
         or lower(coalesce(p.district, '')) like '%' || lower(trim(p_q)) || '%'
         or similarity(lower(p.name), lower(trim(p_q))) > 0.25)
  order by
    case when coalesce(trim(p_q), '') = '' then 0 else -similarity(lower(p.name), lower(trim(p_q))) end,
    public.haversine_m(p_lat, p_lng, p.lat, p.lng)
  limit least(greatest(p_limit, 1), 200)
$$;
revoke execute on function public.search_pitches(float8, float8, text, boolean, boolean, int) from public, anon, authenticated;
grant execute on function public.search_pitches(float8, float8, text, boolean, boolean, int) to authenticated;

create or replace function public.get_pitch(p_id uuid, p_lat float8, p_lng float8)
returns jsonb language sql stable security definer set search_path = public as $$
  select public.pitch_json(p, p_lat, p_lng) || jsonb_build_object('lastMatch', (
    select jsonb_build_object('format', m.format, 'pitchPriceKurus', m.pitch_price_kurus)
    from public.matches m
    where m.pitch_id = p.id and m.status <> 'cancelled'
    order by m.starts_at desc
    limit 1))
  from public.pitches p
  where p.id = p_id and p.status in ('approved', 'unverified')
$$;
revoke execute on function public.get_pitch(uuid, float8, float8) from public, anon, authenticated;
grant execute on function public.get_pitch(uuid, float8, float8) to authenticated;

-- Sahalarım: a claim on a pitch that was rejected disappears with it.
create or replace function public.my_pitches(p_lat float8, p_lng float8)
returns setof jsonb language sql stable security definer set search_path = public as $$
  select public.pitch_json(p, p_lat, p_lng) || jsonb_build_object('claimStatus', o.status)
  from public.pitch_owners o join public.pitches p on p.id = o.pitch_id
  where o.user_id = auth.uid() and o.status in ('pending', 'verified') and p.status <> 'rejected'
  order by o.created_at desc
$$;
revoke execute on function public.my_pitches(float8, float8) from public, anon, authenticated;
grant execute on function public.my_pitches(float8, float8) to authenticated;

-- create_match (0021) without the creator's exception for their own unapproved pitch.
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
