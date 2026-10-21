-- 10l (2026-10-21): stricter leaving, for every match.
-- · Free "changed my mind" leave within 30 min of joining, if kick-off is at least 6 h away.
-- · ≥ 24 h before: free (as before). Under 24 h: late cancel (as before, weighs like a no-show).
-- · After the fill deadline (fill_by for booked hours, else the join deadline): also a strike.
-- · Forgiven when the seat is refilled before kick-off (a bench player moves up or someone joins).
-- · 2 strikes (no-shows or after-deadline leaves) in 30 days: no joining or creating for 7 days.

alter table public.profiles add column paused_until timestamptz;

insert into public.app_config(key, value) values
  ('leave_grace_minutes', '30'), ('leave_grace_min_hours_before', '6'), ('pause_days', '7'), ('pause_strikes', '2')
on conflict (key) do nothing;

-- 0020's guard + paused_until (server-set only).
create or replace function public.profiles_guard() returns trigger
language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.trust := 'new'; new.is_admin := false; new.is_on_hold := false; new.is_banned := false;
      new.reliability := null; new.matches_played := 0; new.fair_play_avg := null; new.deleted_at := null;
      new.paused_until := null;
    elsif new.trust is distinct from old.trust or new.is_on_hold is distinct from old.is_on_hold
       or new.is_banned is distinct from old.is_banned or new.reliability is distinct from old.reliability
       or new.matches_played is distinct from old.matches_played or new.fair_play_avg is distinct from old.fair_play_avg
       or new.is_admin is distinct from old.is_admin or new.deleted_at is distinct from old.deleted_at
       or new.paused_until is distinct from old.paused_until then
      raise exception 'not allowed';
    end if;
  end if;
  return new;
end $$;

-- The leave rules for one seat right now.
create or replace function public.leave_terms(p_m public.matches, p_p public.participants)
returns table (free boolean, grace boolean, strike boolean)
language sql stable security definer set search_path = public as $$
  with t as (select
    now() - p_p.created_at <= make_interval(mins => public.cfg_int('leave_grace_minutes'))
      and p_m.starts_at - now() >= make_interval(hours => public.cfg_int('leave_grace_min_hours_before')) as grace,
    now() > coalesce(p_m.fill_by, p_m.join_deadline) as strike)
  select (p_m.starts_at - now()) >= make_interval(hours => public.cfg_int('free_cancel_hours'))
           or public.free_leave_after_reschedule(p_m, p_p) or t.grace,
         t.grace,
         t.strike and not t.grace
  from t
$$;
revoke execute on function public.leave_terms(public.matches, public.participants) from public, anon, authenticated;

-- 0023's preview_cancel + grace and "counts as a no-show".
drop function public.preview_cancel(uuid);
create function public.preview_cancel(p_participant_id uuid)
returns table (refundable boolean, amount_kurus int, hours_left numeric, grace boolean, counts_as_no_show boolean)
language sql stable security definer set search_path = public as $$
  select lt.free,
         coalesce((select pay.amount_kurus from public.payments pay where pay.participant_id = p.id and pay.status = 'succeeded' limit 1), 0),
         round(extract(epoch from (m.starts_at - now())) / 3600, 1),
         lt.grace,
         not lt.free and lt.strike
  from public.participants p join public.matches m on m.id = p.match_id, public.leave_terms(m, p) lt
  where p.id = p_participant_id and p.user_id = auth.uid()
$$;
revoke execute on function public.preview_cancel(uuid) from public, anon, authenticated;
grant execute on function public.preview_cancel(uuid) to authenticated;

-- A late leaver whose seat got refilled before kick-off: no effect (status as a free leave).
-- p_participant: that seat; null = the match's earliest unforgiven late leave.
create or replace function public.forgive_late_cancel(p_match_id uuid, p_participant uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_p public.participants;
begin
  select p.* into v_p from public.participants p join public.matches m on m.id = p.match_id
   where p.match_id = p_match_id and p.status = 'cancelled_late' and m.starts_at > now()
     and (p_participant is null or p.id = p_participant)
   order by p.cancelled_at, p.id limit 1 for update of p;
  if v_p.id is null then return; end if;
  update public.participants set status = 'cancelled_refund' where id = v_p.id;
  update public.payments set status = 'refund_requested', refund_reason = 'seat_refilled', updated_at = now()
    where participant_id = v_p.id and status = 'succeeded';
  perform public.log_event(v_p.user_id, 'late_cancel_forgiven', p_match_id);
  perform public.recompute_reliability(v_p.user_id);
end $$;
revoke execute on function public.forgive_late_cancel(uuid, uuid) from public, anon, authenticated;

-- 0009's show-up rate + the pause. Strikes count from the end of the last pause, so an expired
-- pause doesn't start again from the same strikes. ponytail: forgiveness after a pause started
-- doesn't lift it.
create or replace function public.recompute_reliability(p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_checked int; v_total int; v_strikes int;
  v_prof public.profiles;
  v_since timestamptz;
begin
  with last20 as (
    select status from public.participants
    where user_id = p_user and status in ('checked_in', 'no_show', 'cancelled_late')
    order by created_at desc limit 20
  )
  select count(*) filter (where status = 'checked_in'), count(*) into v_checked, v_total from last20;

  update public.profiles
    set reliability = case when v_total >= 3 then round(v_checked::numeric / v_total, 3) else null end
    where id = p_user
    returning * into v_prof;

  if v_prof.paused_until > now() then return; end if;
  v_since := greatest(now() - interval '30 days', coalesce(v_prof.paused_until, '-infinity'));
  select count(*) into v_strikes from public.participants p join public.matches m on m.id = p.match_id
   where p.user_id = p_user and (
     (p.status = 'no_show' and m.starts_at > v_since)
     or (p.status = 'cancelled_late' and p.cancelled_at > v_since and p.cancelled_at > coalesce(m.fill_by, m.join_deadline)));
  if v_strikes >= public.cfg_int('pause_strikes') then
    update public.profiles set paused_until = now() + make_interval(days => public.cfg_int('pause_days')) where id = p_user;
    perform public.log_event(p_user, 'paused', null, jsonb_build_object('strikes', v_strikes));
    perform public.notify(p_user, 'paused', 'Maçlara katılımın 7 gün durdu',
      format('Son 30 günde %s kez maça gelmedin ya da son anda ayrıldın. %s tarihinden sonra yine katılabilirsin.',
        v_strikes, to_char((now() + make_interval(days => public.cfg_int('pause_days'))) at time zone 'Europe/Istanbul', 'DD.MM HH24:MI')));
  end if;
end $$;
revoke execute on function public.recompute_reliability(uuid) from public, anon, authenticated;

-- 0030's trigger + the pause check for no-shows confirmed by teammates' flags.
create or replace function public.log_no_show() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.log_event(new.user_id, 'no_show', new.match_id);
  perform public.recompute_reliability(new.user_id);
  return null;
end $$;

-- 0023's cancel_seat with the new terms. The bench trigger may already have forgiven the leave
-- (a bench player took the seat), so the status is read back before counting it.
create or replace function public.cancel_seat(p_participant_id uuid)
returns text  -- 'refund' | 'late_no_refund'
language plpgsql security definer set search_path = public as $$
declare
  v_p public.participants;
  v_m public.matches;
  v_lt record;
  v_now_status participant_status_t;
begin
  select * into v_p from public.participants where id = p_participant_id and user_id = auth.uid() for update;
  if v_p.id is null then raise exception 'not_found'; end if;
  if v_p.is_organizer then raise exception 'organizer_must_cancel_match'; end if;
  if v_p.status not in ('held','reserved') then raise exception 'not_cancellable'; end if;
  select * into v_m from public.matches where id = v_p.match_id;
  if now() >= v_m.starts_at then raise exception 'match_started'; end if;
  select * into v_lt from public.leave_terms(v_m, v_p);

  update public.participants
    set status = case when v_lt.free or v_p.status = 'held' then 'cancelled_refund'::participant_status_t
                      else 'cancelled_late'::participant_status_t end,
        cancelled_at = now()
    where id = v_p.id;
  select status into v_now_status from public.participants where id = v_p.id;

  if v_now_status = 'cancelled_refund' then
    update public.payments set status = 'refund_requested', refund_reason = 'player_cancel', updated_at = now()
      where participant_id = v_p.id and status = 'succeeded';
    perform public.log_event(auth.uid(), 'cancel', v_m.id, jsonb_build_object('grace', v_lt.grace));
    return 'refund';
  end if;
  perform public.log_event(auth.uid(), case when v_lt.strike then 'very_late_cancel' else 'late_cancel' end, v_m.id);
  perform public.recompute_reliability(auth.uid());
  return 'late_no_refund';
end $$;

-- 0046's promote_bench + the leaver whose seat the bench player takes is forgiven.
create or replace function public.promote_bench()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_m public.matches; v_next public.participants; v_pitch text;
begin
  select * into v_m from public.matches where id = new.match_id for update;
  if v_m.status not in ('open', 'booking', 'confirmed') or v_m.starts_at <= now()
     or public.seats_taken(v_m.id) >= v_m.capacity then
    return null;
  end if;
  select * into v_next from public.participants
  where match_id = v_m.id and bench and status in ('held', 'reserved', 'checked_in')
  order by created_at, id limit 1;
  if v_next.id is null then return null; end if;

  update public.participants set bench = false, team = (
      select case when count(*) filter (where team = 2) < count(*) filter (where team = 1) then 2 else 1 end
      from public.participants
      where match_id = v_m.id and status in ('held', 'reserved', 'checked_in') and not bench)
    where id = v_next.id;
  select name into v_pitch from public.pitches where id = v_m.pitch_id;
  perform public.notify(v_next.user_id, 'bench_promoted', 'Kadroya girdin',
    format('%s · %s · Yedekten sahaya geçtin.', v_pitch, to_char(v_m.starts_at at time zone 'Europe/Istanbul', 'DD.MM HH24:MI')),
    jsonb_build_object('match_id', v_m.id));
  if new.status = 'cancelled_late' then perform public.forgive_late_cancel(v_m.id, new.id); end if;
  return null;
end $$;

-- 0056's reserve_seat + paused players can't join; a new field seat forgives an earlier late leave.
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
