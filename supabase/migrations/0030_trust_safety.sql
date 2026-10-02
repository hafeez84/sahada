-- Phase 7 — trust & safety (SPEC §8, §9): event gaps, devices, risk score with hold/ban,
-- trust levels, rating rings, report limits, admin review of accounts and user reports.
-- Payment rules (§9.2 card testing, distinct cards; §9.3 payment attempts) wait for Phase 4.

-- ---------------------------------------------------------------- events (§9.1)
create or replace function public.log_signup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.log_event(new.id, 'signup');
  return null;
end $$;
revoke execute on function public.log_signup() from public, anon, authenticated;
create trigger profiles_log_signup after insert on public.profiles for each row execute function public.log_signup();

-- no_show is set by run_lifecycle_for_match at the played transition; log it where it happens.
create or replace function public.log_no_show() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.log_event(new.user_id, 'no_show', new.match_id);
  return null;
end $$;
revoke execute on function public.log_no_show() from public, anon, authenticated;
create trigger participants_log_no_show after update of status on public.participants
  for each row when (new.status = 'no_show' and old.status is distinct from 'no_show') execute function public.log_no_show();

-- Check-in rejections used to log and then raise, which rolled the event back. They now return
-- the reason so the event persists ('ok' | 'too_far' | 'invalid_code'; other errors still raise).
create or replace function public.check_in_at(p_user uuid, p_match_id uuid, p_code text,
  p_lat float8, p_lng float8, p_now timestamptz)
returns text
language plpgsql security definer set search_path = public as $$
declare
  v_m public.matches;
  v_pitch public.pitches;
  v_bucket bigint := floor(extract(epoch from p_now) / 60);
  v_dist int;
  v_method text;
begin
  select * into v_m from public.matches where id = p_match_id;
  if v_m.id is null or v_m.status <> 'confirmed' then raise exception 'not_confirmed'; end if;
  if p_now < v_m.starts_at - make_interval(mins => public.cfg_int('checkin_open_minutes_before'))
     or p_now > v_m.starts_at + make_interval(mins => public.cfg_int('checkin_close_minutes_after')) then
    raise exception 'checkin_closed';
  end if;
  select * into v_pitch from public.pitches where id = v_m.pitch_id;

  if p_code is not null and (p_code = public.checkin_code_for(p_match_id, v_bucket)
                             or p_code = public.checkin_code_for(p_match_id, v_bucket - 1)) then
    v_method := 'qr';
  elsif p_lat is not null and p_lng is not null then
    v_dist := public.haversine_m(p_lat, p_lng, v_pitch.lat, v_pitch.lng);
    if v_dist > public.cfg_int('checkin_radius_m') then
      perform public.log_event(p_user, 'checkin_reject', p_match_id, jsonb_build_object('distance_m', v_dist));
      return 'too_far';
    end if;
    v_method := 'gps';
  else
    perform public.log_event(p_user, 'checkin_reject', p_match_id, jsonb_build_object('reason', 'bad_code'));
    return 'invalid_code';
  end if;

  update public.participants set status = 'checked_in', checked_in_at = p_now,
         checkin_method = v_method, checkin_distance_m = v_dist
  where match_id = p_match_id and user_id = p_user and status = 'reserved';
  if not found then raise exception 'no_reserved_seat'; end if;
  perform public.log_event(p_user, 'checkin_ok', p_match_id, jsonb_build_object('method', v_method));
  return 'ok';
end $$;

-- otp_fail (0028 body + the event; the user is unknown before sign-in, so the phone goes in the payload).
create or replace function public.otp_record_failure(p_phone text)
returns int language plpgsql security definer set search_path = public as $$
declare v_failures int;
begin
  if p_phone !~ '^90[0-9]{10}$' then raise exception 'invalid_phone'; end if;
  insert into public.otp_attempts(phone, failures) values (p_phone, 1)
  on conflict (phone) do update set failures = public.otp_attempts.failures + 1, updated_at = now()
  returning failures into v_failures;

  if v_failures >= public.cfg_int('otp_max_failures') then
    update public.otp_attempts
       set locked_until = now() + make_interval(mins => public.cfg_int('otp_lockout_minutes')), failures = 0, updated_at = now()
     where phone = p_phone;
  end if;
  perform public.log_event(null, 'otp_fail', null, jsonb_build_object('phone', p_phone));
  return public.otp_lockout_seconds(p_phone);
end $$;

-- ---------------------------------------------------------------- devices
alter table public.devices add column first_seen_at timestamptz not null default now();

-- The app sends a random install id (kept in the keychain); only its hash is stored.
create or replace function public.register_device(p_install_id text, p_platform text)
returns void language plpgsql security definer set search_path = public, extensions as $$
declare v_new boolean;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and deleted_at is null) then raise exception 'profile_required'; end if;
  if char_length(coalesce(p_install_id, '')) not between 16 and 200 then raise exception 'invalid_device'; end if;
  insert into public.devices (user_id, device_hash, platform)
  values (auth.uid(), encode(digest(p_install_id, 'sha256'), 'hex'), left(p_platform, 20))
  on conflict (user_id, device_hash) do update set last_seen_at = now(), platform = excluded.platform
  returning (xmax = 0) into v_new;
  if v_new then perform public.log_event(auth.uid(), 'device_seen'); end if;
end $$;
revoke execute on function public.register_device(text, text) from public, anon, authenticated;
grant execute on function public.register_device(text, text) to authenticated;

-- ---------------------------------------------------------------- risk score (§9.2)
alter table public.risk_scores add column cleared_at timestamptz;

-- Bans cancel the user's own upcoming matches (no strike) and give up their seats elsewhere.
create or replace function public.ban_user(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  update public.profiles set is_banned = true, is_on_hold = true where id = p_user;
  for r in select id from public.matches where organizer_id = p_user and status in ('open', 'booking', 'confirmed') loop
    update public.matches set status = 'cancelled', cancelled_reason = 'organizer_banned' where id = r.id;
    perform public.notify_match(r.id, 'match_cancelled', 'Maç iptal edildi', 'Organizatörün hesabı kapatıldı.');
    perform public.request_refunds_for_match(r.id, 'organizer_banned');
    update public.participants set status = 'cancelled_refund', cancelled_at = now()
      where match_id = r.id and status in ('held', 'reserved');
  end loop;
  update public.payments pay set status = 'refund_requested', refund_reason = 'banned', updated_at = now()
    from public.participants p join public.matches m on m.id = p.match_id
   where pay.participant_id = p.id and p.user_id = p_user and pay.status = 'succeeded'
     and p.status in ('held', 'reserved') and m.status in ('open', 'booking', 'confirmed');
  update public.participants p set status = 'cancelled_refund', cancelled_at = now()
    from public.matches m
   where m.id = p.match_id and p.user_id = p_user and p.status in ('held', 'reserved')
     and m.status in ('open', 'booking', 'confirmed');
  perform public.notify(p_user, 'account_banned', 'Hesabın kapatıldı', 'Hesabın güvenlik incelemesi sonucunda kapatıldı.');
end $$;
revoke execute on function public.ban_user(uuid) from public, anon, authenticated;

-- Points per rule over rolling windows, counting only what happened after an admin last
-- cleared the account (risk_scores.cleared_at). Sets hold / ban; never lifts them (admins do).
create or replace function public.compute_risk(p_user uuid)
returns int language plpgsql security definer set search_path = public as $$
declare
  v_prof public.profiles;
  v_since timestamptz := coalesce((select cleared_at from public.risk_scores where user_id = p_user), '-infinity');
  v_score int := 0;
  v_reasons jsonb := '[]';
  n int;
  v_seats int;
begin
  select * into v_prof from public.profiles where id = p_user;
  if v_prof.id is null or v_prof.deleted_at is not null then return 0; end if;

  select count(*) into n from public.events where user_id = p_user and type = 'booking_timeout'
    and created_at > greatest(now() - interval '90 days', v_since);
  if n > 0 then v_score := v_score + 30 * n; v_reasons := v_reasons || jsonb_build_object('rule', 'booking_timeout', 'count', n, 'points', 30 * n); end if;

  select count(*) into n from public.events where user_id = p_user and type = 'organizer_cancel_confirmed'
    and created_at > greatest(now() - interval '90 days', v_since);
  if n > 0 then v_score := v_score + 20 * n; v_reasons := v_reasons || jsonb_build_object('rule', 'organizer_cancel_confirmed', 'count', n, 'points', 20 * n); end if;

  select count(distinct reporter_id) into n from public.reports where reported_id = p_user and status <> 'dismissed'
    and created_at > greatest(now() - interval '30 days', v_since);
  if n >= 3 then v_score := v_score + 40; v_reasons := v_reasons || jsonb_build_object('rule', 'reports', 'count', n, 'points', 40); end if;

  select count(*) into n from public.reports where reported_id = p_user and status = 'actioned'
    and reason in ('fake_match_fraud', 'asked_money_iban') and created_at > v_since;
  if n > 0 then v_score := v_score + 60 * n; v_reasons := v_reasons || jsonb_build_object('rule', 'fraud_confirmed', 'count', n, 'points', 60 * n); end if;

  -- A device link that appeared after the last review: someone already reviewed older ones.
  if exists (select 1 from public.devices d
             join public.devices o on o.device_hash = d.device_hash and o.user_id <> d.user_id
             join public.profiles bp on bp.id = o.user_id and bp.is_banned
             where d.user_id = p_user and greatest(d.first_seen_at, o.first_seen_at) > v_since) then
    v_score := v_score + 100; v_reasons := v_reasons || jsonb_build_object('rule', 'banned_device', 'points', 100);
  end if;

  select count(*) into n from public.events where user_id = p_user and type = 'checkin_reject' and payload ? 'distance_m'
    and created_at > greatest(now() - interval '30 days', v_since);
  if n >= 3 then v_score := v_score + 20; v_reasons := v_reasons || jsonb_build_object('rule', 'checkin_gps_rejects', 'count', n, 'points', 20); end if;

  if exists (select 1 from public.events where user_id = p_user and type = 'create_match_new_account' and created_at > v_since) then
    v_score := v_score + 10; v_reasons := v_reasons || jsonb_build_object('rule', 'new_account_match', 'points', 10);
  end if;

  select count(*), count(*) filter (where status = 'no_show') into v_seats, n from public.participants
    where user_id = p_user and status in ('checked_in', 'no_show') and created_at > v_since;
  if v_seats >= 5 and n::numeric / v_seats > 0.3 then
    v_score := v_score + 20; v_reasons := v_reasons || jsonb_build_object('rule', 'no_show_rate', 'count', n, 'points', 20);
  end if;

  insert into public.risk_scores (user_id, score, reasons, updated_at) values (p_user, v_score, v_reasons, now())
  on conflict (user_id) do update set score = excluded.score, reasons = excluded.reasons, updated_at = now();

  if v_score >= public.cfg_int('risk_ban_threshold') and not v_prof.is_banned then
    perform public.ban_user(p_user);
  elsif v_score >= public.cfg_int('risk_hold_threshold') and not v_prof.is_on_hold and not v_prof.is_banned then
    update public.profiles set is_on_hold = true where id = p_user;
    perform public.notify(p_user, 'account_hold', 'Hesabın incelemede',
      'İnceleme bitene kadar maç kuramaz ve maçlara katılamazsın. Ekibimiz seninle iletişime geçebilir.');
  end if;
  return v_score;
end $$;
revoke execute on function public.compute_risk(uuid) from public, anon, authenticated;

create or replace function public.risk_on_event() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.user_id is not null then perform public.compute_risk(new.user_id); end if;
  return null;
end $$;
revoke execute on function public.risk_on_event() from public, anon, authenticated;
create trigger events_compute_risk after insert on public.events for each row
  when (new.type in ('booking_timeout', 'organizer_cancel_confirmed', 'checkin_reject', 'create_match_new_account', 'no_show', 'device_seen'))
  execute function public.risk_on_event();

create or replace function public.risk_on_report() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.compute_risk(new.reported_id);
  perform public.recompute_trust(new.reported_id);
  return null;
end $$;
revoke execute on function public.risk_on_report() from public, anon, authenticated;

-- ---------------------------------------------------------------- trust levels (§8)
-- Ruling: trusted_organizer also needs the verified-player conditions.
create or replace function public.recompute_trust(p_user uuid)
returns trust_t language plpgsql security definer set search_path = public as $$
declare
  v_prof public.profiles;
  v_verified boolean;
  v_hosted int;
  v_cancels int;
  v_trust trust_t;
begin
  select * into v_prof from public.profiles where id = p_user;
  if v_prof.id is null or v_prof.deleted_at is not null then return null; end if;

  v_verified := v_prof.photo_path is not null
    and (select count(*) from public.participants where user_id = p_user and status = 'checked_in') >= 2
    and not exists (select 1 from public.reports where reported_id = p_user and status = 'open');
  select count(*) into v_hosted from public.matches where organizer_id = p_user and status = 'played';
  select count(*) into v_cancels from public.events where user_id = p_user and type in ('organizer_cancel', 'organizer_cancel_confirmed');

  v_trust := case
    when v_verified and v_hosted >= 5 and v_cancels::numeric / (v_hosted + v_cancels) < 0.10
         and not exists (select 1 from public.events where user_id = p_user
                         and type in ('booking_timeout', 'organizer_cancel_confirmed') and created_at > now() - interval '60 days')
      then 'trusted_organizer'
    when v_verified then 'verified'
    else 'new' end::trust_t;
  update public.profiles set trust = v_trust where id = p_user and trust is distinct from v_trust;
  return v_trust;
end $$;
revoke execute on function public.recompute_trust(uuid) from public, anon, authenticated;

create trigger reports_compute_risk after insert or update of status on public.reports
  for each row execute function public.risk_on_report();

-- Played matches change everyone's counts: organizer and checked-in players.
create or replace function public.trust_on_played() returns trigger
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  perform public.recompute_trust(new.organizer_id);
  for r in select user_id from public.participants where match_id = new.id and status = 'checked_in' loop
    perform public.recompute_trust(r.user_id);
  end loop;
  return null;
end $$;
revoke execute on function public.trust_on_played() from public, anon, authenticated;
create trigger matches_trust_on_played after update of status on public.matches
  for each row when (new.status = 'played' and old.status is distinct from 'played') execute function public.trust_on_played();

-- Nightly: windows age out, photos get added, reports get resolved.
create or replace function public.run_trust_risk()
returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select id from public.profiles where deleted_at is null loop
    perform public.compute_risk(r.id);
    perform public.recompute_trust(r.id);
    n := n + 1;
  end loop;
  return n;
end $$;
revoke execute on function public.run_trust_risk() from public, anon, authenticated;
-- 00:00 UTC = 03:00 Istanbul.
select cron.schedule('sahada-trust-risk', '0 0 * * *', $$ select public.run_trust_risk(); $$);

-- ---------------------------------------------------------------- rating rings (§9.2)
-- Two people rating each other 5★ ≥ 3 times, with < 2 other raters, don't count for each other.
create or replace function public.recompute_fair_play(p_user uuid)
returns void language sql security definer set search_path = public as $$
  update public.profiles p set fair_play_avg = sub.avg_rating
  from (
    select round(avg(r.fair_play), 2) as avg_rating, count(*) as n
    from public.ratings r
    where r.ratee_id = p_user and r.fair_play is not null
      and not (
        (select count(*) from public.ratings x where x.rater_id = r.rater_id and x.ratee_id = p_user and x.fair_play = 5) >= 3
        and (select count(*) from public.ratings y where y.rater_id = p_user and y.ratee_id = r.rater_id and y.fair_play = 5) >= 3
        and (select count(distinct z.rater_id) from public.ratings z where z.ratee_id = p_user and z.rater_id <> r.rater_id) < 2)
  ) sub
  where p.id = p_user and sub.n >= 3
$$;
revoke execute on function public.recompute_fair_play(uuid) from public, anon, authenticated;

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

    if (r ->> 'showed_up')::boolean is false then
      perform public.log_event(v_user, 'rate_no_show_flag', p_match_id, jsonb_build_object('ratee_id', v_ratee));
    end if;
    perform public.recompute_fair_play(v_ratee);
  end loop;
  -- A ring involves both sides: my own average may change too.
  perform public.recompute_fair_play(v_user);

  perform public.log_event(v_user, 'submit_ratings', p_match_id);
end $$;

-- ---------------------------------------------------------------- limits (§9.3)
create or replace function public.report_user(p_reported uuid, p_reason report_reason_t, p_details text default null, p_match_id uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null or not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'profile_required'; end if;
  if p_reported = auth.uid() then raise exception 'cannot_report_self'; end if;
  if (select count(*) from public.reports where reporter_id = auth.uid() and created_at > now() - interval '1 day')
     + (select count(*) from public.pitch_reports where user_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'report_limit';
  end if;
  insert into public.reports(reporter_id, reported_id, match_id, reason, details)
  values (auth.uid(), p_reported, p_match_id, p_reason, nullif(trim(p_details), ''))
  returning id into v_id;
  perform public.log_event(auth.uid(), 'report_user', p_match_id);
  return v_id;
end $$;

create or replace function public.report_pitch(p_pitch_id uuid, p_reason text, p_details text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and deleted_at is null) then raise exception 'profile_required'; end if;
  if (select count(*) from public.reports where reporter_id = auth.uid() and created_at > now() - interval '1 day')
     + (select count(*) from public.pitch_reports where user_id = auth.uid() and created_at > now() - interval '1 day') >= 10 then
    raise exception 'report_limit';
  end if;
  -- One open report per person per pitch; a second report updates it.
  update public.pitch_reports set reason = p_reason, details = nullif(trim(p_details), ''), created_at = now()
   where pitch_id = p_pitch_id and user_id = auth.uid() and status = 'open';
  if not found then
    insert into public.pitch_reports (pitch_id, user_id, reason, details)
    values (p_pitch_id, auth.uid(), p_reason, nullif(trim(p_details), ''));
  end if;
end $$;

-- Banned accounts can't write in match chats (0027 body + the check).
create or replace function public.send_match_message(p_match_id uuid, p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_body text := trim(coalesce(p_body, ''));
  v_id uuid;
begin
  if exists (select 1 from public.profiles where id = v_user and is_banned) then raise exception 'account_on_hold'; end if;
  if not public.in_match_chat(p_match_id) then raise exception 'not_in_match'; end if;
  if (select status from public.matches where id = p_match_id) = 'cancelled' then raise exception 'match_cancelled'; end if;
  if char_length(v_body) not between 1 and 1000 then raise exception 'invalid_message'; end if;
  if (select count(*) from public.match_messages where user_id = v_user and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'rate_limited';
  end if;
  insert into public.match_messages (match_id, user_id, body) values (p_match_id, v_user, v_body) returning id into v_id;
  return v_id;
end $$;

-- ---------------------------------------------------------------- admin review
create or replace function public.admin_queue()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return jsonb_build_object(
    'pitches', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'city', p.city, 'district', p.district, 'phone', p.phone,
        'phoneVerified', p.phone_verified_at is not null,
        'lat', p.lat, 'lng', p.lng, 'createdAt', p.created_at,
        'by', (select first_name || ' ' || left(last_name, 1) || '.' from public.profiles where id = p.created_by),
        'byPhone', (select u.phone from auth.users u where u.id = p.created_by),
        'nearby', (select count(*) from public.pitches q where q.id <> p.id and q.status in ('approved', 'unverified')
                    and public.haversine_m(p.lat, p.lng, q.lat, q.lng) <= 150))
      order by p.created_at) from public.pitches p where p.status = 'pending'), '[]'),
    'claims', coalesce((select jsonb_agg(jsonb_build_object(
        'pitchId', p.id, 'pitchName', p.name, 'city', p.city, 'pitchPhone', p.phone,
        'userId', o.user_id, 'note', o.note, 'createdAt', o.created_at,
        'user', (select first_name || ' ' || last_name from public.profiles where id = o.user_id),
        'userPhone', (select u.phone from auth.users u where u.id = o.user_id))
      order by o.created_at) from public.pitch_owners o join public.pitches p on p.id = o.pitch_id where o.status = 'pending'), '[]'),
    'reports', coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'pitchId', p.id, 'pitchName', p.name, 'city', p.city, 'reason', r.reason,
        'details', r.details, 'createdAt', r.created_at,
        'count', (select count(*) from public.pitch_reports r2 where r2.pitch_id = p.id and r2.status = 'open'))
      order by r.created_at) from public.pitch_reports r join public.pitches p on p.id = r.pitch_id where r.status = 'open'), '[]'),
    'userReports', coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'reason', r.reason, 'details', r.details, 'matchId', r.match_id, 'createdAt', r.created_at,
        'reportedId', r.reported_id,
        'reported', (select first_name || ' ' || last_name from public.profiles where id = r.reported_id),
        'reportedPhone', (select u.phone from auth.users u where u.id = r.reported_id),
        'reporter', (select first_name || ' ' || last_name from public.profiles where id = r.reporter_id),
        'count', (select count(*) from public.reports r2 where r2.reported_id = r.reported_id and r2.status = 'open'))
      order by r.created_at) from public.reports r where r.status = 'open'), '[]'),
    'accounts', coalesce((select jsonb_agg(jsonb_build_object(
        'userId', p.id, 'name', p.first_name || ' ' || p.last_name, 'banned', p.is_banned,
        'phone', (select u.phone from auth.users u where u.id = p.id),
        'score', coalesce(rs.score, 0), 'reasons', coalesce(rs.reasons, '[]'), 'updatedAt', rs.updated_at)
      order by rs.score desc nulls last) from public.profiles p left join public.risk_scores rs on rs.user_id = p.id
      where (p.is_on_hold or p.is_banned) and p.deleted_at is null), '[]')
  );
end $$;

-- clear: lift hold/ban; older events stop counting (cleared_at). ban: close the account now.
create or replace function public.admin_review_account(p_user uuid, p_action text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_action = 'clear' then
    update public.profiles set is_on_hold = false, is_banned = false where id = p_user;
    insert into public.risk_scores (user_id, score, reasons, cleared_at) values (p_user, 0, '[]', now())
    on conflict (user_id) do update set score = 0, reasons = '[]', cleared_at = now(), updated_at = now();
    perform public.notify(p_user, 'account_cleared', 'Hesabın açıldı', 'İnceleme tamamlandı, tekrar maç kurabilir ve katılabilirsin.');
  elsif p_action = 'ban' then
    perform public.ban_user(p_user);
  else
    raise exception 'invalid_action';
  end if;
  perform public.log_event(auth.uid(), 'admin_review_account', null, jsonb_build_object('user_id', p_user, 'action', p_action));
end $$;
revoke execute on function public.admin_review_account(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_review_account(uuid, text) to authenticated;

-- actioned: the report was true (fraud/IBAN reasons then score +60); dismissed: it wasn't.
create or replace function public.admin_resolve_user_report(p_report_id uuid, p_action text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_action not in ('actioned', 'dismissed') then raise exception 'invalid_action'; end if;
  update public.reports set status = p_action where id = p_report_id and status = 'open';
  if not found then raise exception 'not_open'; end if;
end $$;
revoke execute on function public.admin_resolve_user_report(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_resolve_user_report(uuid, text) to authenticated;
