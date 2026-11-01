-- 10n gap audit: server-side fixes found after 0070. One section per fix; each says what it extends.

-- assert_owner_slot (0070): only upcoming matches count toward the 10-per-field limit (a past draft never
-- leaves 'draft', so it locked a pending claimant out), and the fields of a pending claim count too (a
-- newly added pitch has pitch_count 1 while the claim declares e.g. 4 fields).
create or replace function public.assert_owner_slot(p_user uuid, p_pitch_id uuid, p_field text, p_starts timestamptz, p_ends timestamptz,
  p_slot_ids uuid[] default '{}')
returns void language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.matches
      where organizer_id = p_user and pitch_id = p_pitch_id and owner_hosted and status in ('draft', 'open', 'booking', 'confirmed')
        and starts_at > now())
     >= 10 * (select greatest(pitch_count, cardinality(public.owner_field_labels(p_pitch_id, p_user))) from public.pitches where id = p_pitch_id) then
    raise exception 'organizer_limit_reached';
  end if;
  if exists (select 1 from public.matches
      where pitch_id = p_pitch_id and field_label = p_field and (status in ('open', 'booking', 'confirmed') or (status = 'draft' and organizer_id = p_user))
        and tstzrange(starts_at, ends_at) && tstzrange(p_starts, p_ends)) then
    raise exception 'field_time_conflict';
  end if;
end $$;
revoke execute on function public.assert_owner_slot(uuid, uuid, text, timestamptz, timestamptz, uuid[]) from public, anon, authenticated;

-- admin_review_claim (0066): a rejection by the Sahada team is pushed too, like owner_review_claim's.
create or replace function public.admin_review_claim(p_pitch_id uuid, p_user_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_approve then perform public.approve_claim(p_pitch_id, p_user_id);
  else
    update public.pitch_owners set status = 'rejected', escalated = false
     where pitch_id = p_pitch_id and user_id = p_user_id and status = 'pending';
    if not found then raise exception 'not_pending'; end if;
    perform public.discard_drafts(p_pitch_id, p_user_id);
    perform public.notify(p_user_id, 'owner_rejected', 'Yönetici isteğin reddedildi',
      'Sahada ekibi talebini onaylamadı. Bir yanlışlık varsa bize yaz.', jsonb_build_object('pitch_id', p_pitch_id));
  end if;
end $$;

-- owner_week (0066): hours are no longer posted (0069/0070), so the last price comes from the latest
-- owner-hosted match at the pitch, then from an old posted hour.
create or replace function public.owner_week(p_pitch_id uuid, p_from date default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_from timestamptz := (coalesce(p_from, (now() at time zone 'Europe/Istanbul')::date)::timestamp) at time zone 'Europe/Istanbul';
  v_to timestamptz := v_from + interval '7 days';
  v_verified boolean;
begin
  if not public.prepares_pitch(p_pitch_id) then raise exception 'not_owner'; end if;
  v_verified := public.manages_pitch(p_pitch_id);
  return jsonb_build_object(
    'fields', to_jsonb(public.owner_field_labels(p_pitch_id, auth.uid())),
    'verified', v_verified,
    'isPartner', (select is_partner from public.pitches where id = p_pitch_id),
    'lastPriceKurus', coalesce(
      (select pitch_price_kurus from public.matches where pitch_id = p_pitch_id and owner_hosted
        and (v_verified or organizer_id = auth.uid()) order by created_at desc limit 1),
      (select price_kurus from public.pitch_slots where pitch_id = p_pitch_id
        and (v_verified or created_by = auth.uid()) order by created_at desc limit 1)),
    'slots', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'field', s.field_label, 'startsAt', s.starts_at,
        'endsAt', s.ends_at, 'priceKurus', s.price_kurus, 'matchId', case when v_verified or s.created_by = auth.uid() then s.match_id end,
        'pending', s.pending) order by s.starts_at, s.field_label)
      from public.pitch_slots s where s.pitch_id = p_pitch_id and s.starts_at >= v_from and s.starts_at < v_to
        and (not s.pending or s.created_by = auth.uid())), '[]'),
    'matches', coalesce((select jsonb_agg(public.owner_match_row(m) order by m.starts_at)
      from public.matches m where m.pitch_id = p_pitch_id and m.starts_at >= v_from and m.starts_at < v_to
        and m.status <> 'cancelled'
        and (m.organizer_id = auth.uid() or (v_verified and m.status <> 'draft'))), '[]')
  );
end $$;
revoke execute on function public.owner_week(uuid, date) from public, anon, authenticated;
grant execute on function public.owner_week(uuid, date) to authenticated;

-- push_notifications (0067): the push data carries the pitch (owner pushes put pitch_id in data), so a tap
-- opens the right pitch for an owner with several.
create or replace function public.push_notifications()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_headers jsonb := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json');
  v_token text := public.service_secret('EXPO_ACCESS_TOKEN');
  v_batch jsonb;
begin
  if v_token is not null then v_headers := v_headers || jsonb_build_object('Authorization', 'Bearer ' || v_token); end if;
  for v_batch in
    select jsonb_agg(m.msg) from (
      select jsonb_build_object('to', d.push_token, 'title', n.title, 'body', n.body, 'sound', 'default',
               'data', jsonb_build_object('type', n.type, 'matchId', coalesce(n.data ->> 'match_id', n.data ->> 'tournament_id'), 'pitchId', n.data ->> 'pitch_id', 'id', n.id)) as msg,
             (row_number() over () - 1) / 100 as chunk
      from new_rows n
      join public.profiles pr on pr.id = n.user_id and pr.deleted_at is null
      join public.devices d on d.user_id = n.user_id and d.push_token is not null
      where (n.type not in ('match_soon', 'checkin_open', 'owner_today', 'owner_post_hours') or pr.push_reminders)
        and (n.type not in ('fav_match', 'seat_left', 'weekly_digest') or pr.push_nearby)) m
    group by m.chunk
  loop
    perform net.http_post(url := 'https://exp.host/--/api/v2/push/send', body := v_batch, headers := v_headers);
  end loop;
  update public.notifications set sent_at = now() where id in (select id from new_rows);
  return null;
end $$;

-- slots_follow_match (0061): posted hours can't be seen or booked any more, so a cancelled match no longer
-- frees its future hours (and pushes 'hour_free'); it deletes them. The booked_hour time-change guard stays.
create or replace function public.slots_follow_match()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'UPDATE' and (new.starts_at is distinct from old.starts_at or new.ends_at is distinct from old.ends_at)
     and exists (select 1 from public.pitch_slots where match_id = new.id) then
    raise exception 'booked_hour';
  end if;
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    delete from public.pitch_slots where match_id = new.id and starts_at > now();
  end if;
  return new;
end $$;
revoke execute on function public.slots_follow_match() from public, anon, authenticated;

-- organizer_cancel_match (0070): when a co-owner cancels a match another owner opened, that owner (no seat,
-- so notify_match skips them) is told. New type 'owner_match_cancelled' opens the owner match screen.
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
  if v_m.organizer_id <> auth.uid() then
    perform public.notify(v_m.organizer_id, 'owner_match_cancelled', 'Maçın iptal edildi',
      to_char(v_m.starts_at at time zone 'Europe/Istanbul', 'DD.MM HH24:MI') || coalesce(' · ' || v_m.field_label, '')
        || ' maçını tesisin diğer yöneticisi iptal etti.', jsonb_build_object('match_id', p_match_id, 'pitch_id', v_m.pitch_id));
  end if;
  perform public.request_refunds_for_match(p_match_id, 'organizer_cancel');
  update public.participants set status = 'cancelled_refund', cancelled_at = now()
    where match_id = p_match_id and status in ('held','reserved');
  perform public.log_event(auth.uid(), case when v_m.status = 'confirmed' then 'organizer_cancel_confirmed' else 'organizer_cancel' end, p_match_id);
end $$;
revoke execute on function public.organizer_cancel_match(uuid, text) from public, anon, authenticated;
grant execute on function public.organizer_cancel_match(uuid, text) to authenticated;

-- reserve_seat (0062) and create_match (0066, player path): a pitch-admin account (is_player = false, no
-- birth year, so 18+ never checked) can't take a seat or organize as a player.
create or replace function public.reserve_seat(p_match_id uuid, p_team smallint default null)
returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_prof public.profiles;
  v_m public.matches;
  v_part uuid;
  v_bench boolean;
begin
  select * into v_prof from public.profiles where id = v_user;
  if v_prof.id is null or v_prof.deleted_at is not null then raise exception 'profile_required'; end if;
  if not v_prof.is_player then raise exception 'player_required'; end if;
  if v_prof.is_on_hold or v_prof.is_banned then raise exception 'account_on_hold'; end if;
  if v_prof.paused_until > now() then raise exception 'paused'; end if;

  -- lock the match row so concurrent reservations cannot oversell
  select * into v_m from public.matches where id = p_match_id for update;
  if v_m.id is null then raise exception 'match_not_found'; end if;
  if exists (select 1 from public.participants where match_id = p_match_id and user_id = v_user and status = 'removed') then
    raise exception 'removed_by_organizer';
  end if;
  if v_m.status not in ('open','booking','confirmed') then raise exception 'match_not_joinable'; end if;
  if now() > v_m.join_deadline then raise exception 'join_deadline_passed'; end if;
  if v_m.women_only and v_prof.gender <> 'female' then raise exception 'women_only'; end if;
  if v_m.priority_until is not null and now() < v_m.priority_until and not exists (
      select 1 from public.participants p where p.match_id = v_m.repeat_of and p.user_id = v_user
        and p.status in ('reserved','checked_in')) then
    raise exception 'priority_window';
  end if;
  if exists (select 1 from public.blocks b where (b.blocker_id = v_user and b.blocked_id = v_m.organizer_id)
                                              or (b.blocker_id = v_m.organizer_id and b.blocked_id = v_user)) then
    raise exception 'blocked';
  end if;
  if exists (select 1 from public.participants where match_id = p_match_id and user_id = v_user
             and status in ('held','reserved','checked_in')) then
    raise exception 'already_joined';
  end if;
  -- A full field sends the player to the bench (no side) while bench seats are left.
  v_bench := public.seats_taken(p_match_id) >= v_m.capacity;
  if v_bench then
    if public.bench_taken(p_match_id) >= v_m.bench_slots then raise exception 'match_full'; end if;
    p_team := null;
  elsif p_team is not null and (p_team not in (1, 2) or not public.team_has_room(v_m, p_team)) then
    raise exception 'team_full';
  end if;

  insert into public.participants(match_id, user_id, status, team, bench)
    values (p_match_id, v_user, 'reserved', p_team, v_bench)
    returning id into v_part;

  if not v_bench then perform public.forgive_late_cancel(p_match_id); end if;
  perform public.log_event(v_user, 'reserve', p_match_id);
  perform public.run_lifecycle_for_match(p_match_id);
  return v_part;
end $$;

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
  p_field_label text default null,
  p_is_private boolean default false,
  p_note text default null,
  p_bench_slots int default 0,
  p_slot_ids uuid[] default null,
  p_kadro_bende boolean default false
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_prof public.profiles;
  v_cap int := case p_format when '5v5' then 10 when '6v6' then 12 when '7v7' then 14 else 16 end;
  v_seat int;
  v_id uuid;
  v_field text;
  v_slots public.pitch_slots[];
  v_n int := coalesce(cardinality(p_slot_ids), 0);
  v_booked boolean;
  v_fill timestamptz;
  -- 10m: an owner whose claim is still pending prepares a draft; approval publishes it.
  v_draft boolean := p_as_owner and not public.manages_pitch(p_pitch_id);
begin
  select * into v_prof from public.profiles where id = v_user;
  if v_prof.id is null or v_prof.deleted_at is not null then raise exception 'profile_required'; end if;
  if not p_as_owner and not v_prof.is_player then raise exception 'player_required'; end if;
  if v_prof.is_on_hold or v_prof.is_banned then raise exception 'account_on_hold'; end if;
  if not p_as_owner and v_prof.paused_until > now() then raise exception 'paused'; end if;
  if p_deadline_hours not in (1,3,6,24) then raise exception 'invalid_deadline'; end if;
  if p_duration_minutes not in (60, 90, 120) then raise exception 'invalid_duration'; end if;
  if p_bench_slots not between 0 and 3 then raise exception 'invalid_bench'; end if;

  -- Posted hours: they set the start, the field and the price (the price sent by the app is ignored).
  if v_n > 0 then
    perform 1 from public.pitch_slots where id = any(p_slot_ids) for update;
    select array_agg(ps order by ps.starts_at) into v_slots from public.pitch_slots ps where ps.id = any(p_slot_ids);
    if coalesce(cardinality(v_slots), 0) <> v_n or v_n > 2 then raise exception 'slot_taken'; end if;
    if exists (select 1 from unnest(v_slots) s where s.match_id is not null or s.pitch_id <> p_pitch_id or s.field_label <> v_slots[1].field_label
                 or (s.pending and s.created_by <> v_user) or (v_draft and not s.pending))
       or (v_n = 2 and v_slots[2].starts_at <> v_slots[1].ends_at) then
      raise exception 'slot_taken';
    end if;
    if (v_n = 1 and p_duration_minutes <> 60) or (v_n = 2 and p_duration_minutes = 60) then raise exception 'invalid_duration'; end if;
    p_starts_at := v_slots[1].starts_at;
    p_pitch_price_kurus := (select sum(s.price_kurus) from unnest(v_slots) s);
    p_field_label := v_slots[1].field_label;
  elsif p_kadro_bende then
    raise exception 'slot_required';
  end if;
  v_booked := v_n > 0 and not p_as_owner;

  if p_starts_at < now() + make_interval(hours => p_deadline_hours) then raise exception 'starts_too_soon'; end if;
  if p_women_only and v_prof.gender <> 'female' and not p_as_owner then raise exception 'women_only_organizer'; end if;
  if not exists (select 1 from public.pitches where id = p_pitch_id
                 and (status in ('approved', 'unverified') or (v_draft and status = 'pending'))) then
    raise exception 'pitch_not_available';
  end if;
  if exists (select 1 from public.pitches where id = p_pitch_id and is_public) then p_pitch_price_kurus := 0; end if;
  p_note := nullif(btrim(p_note), '');

  if v_booked then
    if p_kadro_bende and not (v_prof.matches_played >= 2 and coalesce(v_prof.reliability, 0) >= 0.8) then
      raise exception 'kadro_bende_not_eligible';
    end if;
    if not p_kadro_bende then
      v_fill := p_starts_at - make_interval(hours => public.cfg_int('slot_fill_hours'));
      if v_fill <= now() then raise exception 'slot_too_soon'; end if;
    end if;
    if (select count(*) from public.matches where organizer_id = v_user and booked_hour
          and status in ('open', 'booking', 'confirmed') and starts_at > now())
       >= (case when v_prof.trust = 'new' then 1 else 2 end) then
      raise exception 'booking_limit';
    end if;
  end if;

  if p_as_owner then
    -- Owner hosting at their own pitch: no seat for them, a field is booked instead of a person.
    v_field := public.resolve_field_label(p_pitch_id, v_user, p_field_label);
    perform public.assert_owner_slot(v_user, p_pitch_id, v_field, p_starts_at, p_starts_at + make_interval(mins => p_duration_minutes), coalesce(p_slot_ids, '{}'));
  else
    perform public.assert_organizer_slot(v_user, p_starts_at, p_starts_at + make_interval(mins => p_duration_minutes));
    if v_booked then v_field := p_field_label; end if;
  end if;

  -- seat price: ceil(pitch/capacity) rounded UP to the next 5 ₺ (500 kuruş)
  v_seat := (ceil(ceil(p_pitch_price_kurus::numeric / v_cap) / 500) * 500)::int;

  insert into public.matches(organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, women_only, level, join_deadline,
      owner_hosted, field_label, is_private, note, bench_slots, booked_hour, fill_by, kadro_bende, status)
  values (v_user, p_pitch_id, p_starts_at, p_starts_at + make_interval(mins => p_duration_minutes), p_format, v_cap,
      coalesce(p_min_players, v_cap - 2), p_pitch_price_kurus, v_seat, public.cfg_int('service_fee_kurus'),
      p_women_only, p_level, p_starts_at - make_interval(hours => p_deadline_hours),
      p_as_owner, v_field, p_is_private, p_note, p_bench_slots, v_booked, v_fill, v_booked and p_kadro_bende,
      case when v_draft then 'draft'::match_status_t
           when v_booked and p_kadro_bende then 'confirmed'::match_status_t else 'open'::match_status_t end)
  returning id into v_id;

  -- organizer's own seat: reserved, no service fee (owners hosting at their pitch don't play)
  if not p_as_owner then
    insert into public.participants(match_id, user_id, status, is_organizer) values (v_id, v_user, 'reserved', true);
  end if;

  if v_n > 0 then
    update public.pitch_slots set match_id = v_id where id = any(p_slot_ids);
  end if;
  if v_booked then
    perform public.notify_pitch_owners(p_pitch_id, 'hour_booked', 'Sahada''dan rezervasyon',
      format('%s · %s · %s %s', v_field, to_char(p_starts_at at time zone 'Europe/Istanbul', 'DD.MM HH24:MI'),
             v_prof.first_name, left(v_prof.last_name, 1) || '.'),
      jsonb_build_object('match_id', v_id));
  end if;

  if v_prof.created_at > now() - interval '24 hours' then
    perform public.log_event(v_user, 'create_match_new_account', v_id);
  end if;
  perform public.log_event(v_user, case when v_booked then 'book_hour' else 'create_match' end, v_id);
  return v_id;
end $$;
revoke execute on function public.create_match(uuid, timestamptz, match_format_t, int, int, int, int, boolean, level_t, boolean, text, boolean, text, int, uuid[], boolean) from public, anon, authenticated;
grant execute on function public.create_match(uuid, timestamptz, match_format_t, int, int, int, int, boolean, level_t, boolean, text, boolean, text, int, uuid[], boolean) to authenticated;

-- list_matches (0044): during a repeat match's 24 h priority window only its previous players see it,
-- the same rule reserve_seat uses for 'priority_window'.
create or replace function public.list_matches(
  p_lat float8, p_lng float8,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_format match_format_t default null,
  p_max_distance_km numeric default null,
  p_level level_t default null,
  p_women_only boolean default false,
  p_near_threshold boolean default false,
  p_partner_only boolean default false,
  p_all_cities boolean default false
) returns setof jsonb
language sql stable security definer set search_path = public as $$
  select public.match_json(m, p_lat, p_lng)
  from public.matches m
  join public.pitches pt on pt.id = m.pitch_id
  join public.profiles caller on caller.id = auth.uid()
  where m.status in ('open', 'booking', 'confirmed')
    and m.starts_at > now()
    and not m.is_private
    and (p_from is null or m.starts_at >= p_from)
    and (p_to is null or m.starts_at <= p_to)
    and (p_format is null or m.format = p_format)
    and (p_max_distance_km is null or public.haversine_m(p_lat, p_lng, pt.lat, pt.lng) <= p_max_distance_km * 1000)
    and (p_level is null or m.level is null or m.level = p_level)
    and (not p_women_only or m.women_only)
    and (not p_partner_only or pt.is_partner)
    and (not p_near_threshold or (m.min_players - public.seats_confirmed(m.id)) <= 1)
    and (p_all_cities or pt.city = caller.city)
    and (not m.women_only or caller.gender = 'female')
    and (m.priority_until is null or now() >= m.priority_until or exists (
      select 1 from public.participants p where p.match_id = m.repeat_of and p.user_id = auth.uid()
        and p.status in ('reserved','checked_in')))
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = m.organizer_id)
         or (b.blocker_id = m.organizer_id and b.blocked_id = auth.uid())
    )
  order by public.haversine_m(p_lat, p_lng, pt.lat, pt.lng) asc
$$;
revoke execute on function public.list_matches(float8, float8, timestamptz, timestamptz, match_format_t, numeric, level_t, boolean, boolean, boolean, boolean) from public, anon, authenticated;
grant execute on function public.list_matches(float8, float8, timestamptz, timestamptz, match_format_t, numeric, level_t, boolean, boolean, boolean, boolean) to authenticated;

-- notify_favorites (0026): a repeat match in its priority window is announced only to its previous players.
create or replace function public.notify_favorites()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, type, title, body, data)
  select u.user_id, 'fav_match', 'Favorilerinde yeni maç',
    format('%s · %s', pt.name, to_char(new.starts_at at time zone 'Europe/Istanbul', 'DD.MM HH24:MI')),
    jsonb_build_object('match_id', new.id)
  from (select user_id from public.favorite_pitches where pitch_id = new.pitch_id
        union
        select fc.user_id from public.favorite_crews fc join public.crews c on c.id = fc.crew_id
        where c.owner_id = new.organizer_id) u
  join public.profiles pr on pr.id = u.user_id and pr.deleted_at is null
  join public.pitches pt on pt.id = new.pitch_id
  where u.user_id <> new.organizer_id
    and (not new.women_only or pr.gender = 'female')
    and (new.priority_until is null or now() >= new.priority_until or exists (
      select 1 from public.participants p where p.match_id = new.repeat_of and p.user_id = u.user_id
        and p.status in ('reserved','checked_in')))
    and not exists (select 1 from public.blocks b
      where (b.blocker_id = u.user_id and b.blocked_id = new.organizer_id)
         or (b.blocker_id = new.organizer_id and b.blocked_id = u.user_id))
    and not exists (select 1 from public.notifications n
      where n.user_id = u.user_id and n.type = 'fav_match' and n.created_at > now() - interval '1 hour');
  return null;
end $$;
revoke execute on function public.notify_favorites() from public, anon, authenticated;

-- match_json (0058) + removedMe: the organizer took me off this match, so the app shows why instead of
-- "Maça katıl" (reserve_seat refuses with removed_by_organizer).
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
        'googleRating', pt.google_rating, 'googleRatingCount', pt.google_rating_count,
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
    'isPrivate', p_match.is_private, 'note', p_match.note, 'benchSlots', p_match.bench_slots,
    'rescheduledAt', p_match.rescheduled_at, 'previousStartsAt', p_match.previous_starts_at,
    'canLeaveFree', exists (select 1 from public.participants me
      where me.match_id = p_match.id and me.user_id = auth.uid() and me.status in ('held', 'reserved')
        and public.free_leave_after_reschedule(p_match, me)),
    'removedMe', exists (select 1 from public.participants me where me.match_id = p_match.id and me.user_id = auth.uid() and me.status = 'removed'),
    'participants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', part.id,
        'person', jsonb_build_object('id', pr.id, 'firstName', pr.first_name, 'lastName', pr.last_name, 'verified', pr.trust <> 'new',
          'age', extract(year from now())::int - pr.birth_year, 'positions', pr.positions, 'avatar', pr.avatar,
          'reliabilityPct', round(pr.reliability * 100)::int, 'fairPlayAvg', pr.fair_play_avg),
        'status', part.status, 'isOrganizer', part.is_organizer, 'cashCollected', part.cash_collected,
        'team', part.team, 'bench', part.bench, 'checkinMethod', part.checkin_method
      ) order by part.is_organizer desc, part.created_at, part.id)
      from public.participants part join public.profiles pr on pr.id = part.user_id
      where part.match_id = p_match.id and part.status in ('held', 'reserved', 'checked_in', 'no_show')
    ), '[]'::jsonb)
  )
$$;

-- "Saha ekle" by a pitch admin: the pitch and the claim in one transaction, so a failed claim doesn't
-- leave a pitch behind that pressing again would add a second time.
create or replace function public.add_owned_pitch(p_name text, p_district text, p_address text, p_phone text,
  p_indoor boolean, p_is_public boolean, p_lat float8, p_lng float8, p_note text default null, p_field_labels text[] default '{}')
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  v_id := public.add_pitch(p_name, p_district, p_address, p_phone, p_indoor, p_is_public, p_lat, p_lng);
  perform public.claim_pitch(v_id, p_note, p_field_labels);
  return v_id;
end $$;
revoke execute on function public.add_owned_pitch(text, text, text, text, boolean, boolean, float8, float8, text, text[]) from public, anon, authenticated;
grant execute on function public.add_owned_pitch(text, text, text, text, boolean, boolean, float8, float8, text, text[]) to authenticated;
