-- FIFA-style player card (SPEC §7.5): six attributes (HIZ ŞUT PAS DRİ DEF FİZ) start from the
-- level chosen at signup, nudged by the primary position, and move with teammates' optional skill
-- ratings after each match. Players may pick any number of positions (at least one).
-- Organizers can't delete their account while they still have upcoming matches.

-- ---------------------------------------------------------------- positions
alter table public.profiles add column positions position_t[] not null default '{}';
update public.profiles set positions = array[position] where position is not null;

-- Keep the old single `position` as the primary (first) one; older app builds still send only it.
create or replace function public.profiles_positions_sync() returns trigger
language plpgsql set search_path = public as $$
begin
  if cardinality(new.positions) = 0 and new.position is not null then
    new.positions := array[new.position];
  elsif tg_op = 'UPDATE' and new.position is distinct from old.position and new.positions = old.positions
        and new.position is not null then
    -- An older build changed only `position`: make it the primary, keep the others.
    new.positions := array[new.position] || array_remove(old.positions, new.position);
  end if;
  -- Drop duplicates, keeping the order picked (the first one is the primary position).
  new.positions := array(select x from (select distinct on (x) x, i from unnest(new.positions) with ordinality u(x, i)
                                        order by x, i) d order by i);
  new.position := new.positions[1];
  -- At least one position: checked when a profile is created or its positions are emptied, so
  -- older rows without one can still be updated (holds, trust, admin flags).
  if new.deleted_at is null and cardinality(new.positions) = 0
     and (tg_op = 'INSERT' or old.positions is distinct from new.positions) then
    raise exception 'positions_required' using errcode = 'check_violation';
  end if;
  return new;
end $$;
revoke execute on function public.profiles_positions_sync() from public, anon, authenticated;
create trigger profiles_positions_sync before insert or update of positions, position on public.profiles
  for each row execute function public.profiles_positions_sync();


-- ---------------------------------------------------------------- skill ratings
alter table public.ratings
  add column pace smallint check (pace between 1 and 5),
  add column shooting smallint check (shooting between 1 and 5),
  add column passing smallint check (passing between 1 and 5),
  add column dribbling smallint check (dribbling between 1 and 5),
  add column defending smallint check (defending between 1 and 5),
  add column physical smallint check (physical between 1 and 5);

-- submit_ratings (0030) + optional skills per teammate: {"ratee_id", "fair_play", "showed_up",
-- "skills": {"pace": 1-5, "shooting", "passing", "dribbling", "defending", "physical"}}.
create or replace function public.submit_ratings(p_match_id uuid, p_ratings jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_m public.matches;
  r jsonb;
  v_ratee uuid;
  s jsonb;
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
    s := coalesce(r -> 'skills', '{}');

    insert into public.ratings (match_id, rater_id, ratee_id, fair_play, showed_up,
                                pace, shooting, passing, dribbling, defending, physical)
      values (p_match_id, v_user, v_ratee, nullif(r ->> 'fair_play', '')::smallint, coalesce((r ->> 'showed_up')::boolean, true),
              (s ->> 'pace')::smallint, (s ->> 'shooting')::smallint, (s ->> 'passing')::smallint,
              (s ->> 'dribbling')::smallint, (s ->> 'defending')::smallint, (s ->> 'physical')::smallint)
    on conflict (match_id, rater_id, ratee_id) do update
      set fair_play = excluded.fair_play, showed_up = excluded.showed_up,
          pace = excluded.pace, shooting = excluded.shooting, passing = excluded.passing,
          dribbling = excluded.dribbling, defending = excluded.defending, physical = excluded.physical;

    if (r ->> 'showed_up')::boolean is false then
      perform public.log_event(v_user, 'rate_no_show_flag', p_match_id, jsonb_build_object('ratee_id', v_ratee));
    end if;
    perform public.recompute_fair_play(v_ratee);
  end loop;
  -- A ring involves both sides: my own average may change too.
  perform public.recompute_fair_play(v_user);

  perform public.log_event(v_user, 'submit_ratings', p_match_id);
end $$;

-- ---------------------------------------------------------------- the card
-- Start: beginner 55, intermediate 70, advanced 82 (+ a primary-position nudge). Each teammate
-- skill rating (1-5 → 40/55/70/82/94) then pulls the attribute, with the start counting as 5
-- ratings so one vote can't swing it. Overall = average of the six. Ratings from a mutual
-- 5★ ring (§9.2) don't count, as for fair play.
create or replace function public.player_card(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_prof public.profiles;
  v_base int;
  v_pos position_t;
  v_attrs jsonb := '{}';
  v_sum int := 0;
  a text;
  v_nudge int;
  v_total numeric;
  v_n int;
  v_val int;
  v_raters int;
begin
  select * into v_prof from public.profiles where id = p_user and deleted_at is null;
  if v_prof.id is null then return null; end if;
  v_base := case v_prof.level when 'beginner' then 55 when 'advanced' then 82 else 70 end;
  v_pos := coalesce(v_prof.positions[1], v_prof.position);

  foreach a in array array['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'] loop
    v_nudge := case
      when v_pos = 'forward' and a = 'shooting' then 6 when v_pos = 'forward' and a in ('pace', 'dribbling') then 3
      when v_pos = 'forward' and a = 'defending' then -6
      when v_pos = 'midfielder' and a = 'passing' then 6 when v_pos = 'midfielder' and a = 'dribbling' then 3
      when v_pos = 'defender' and a = 'defending' then 6 when v_pos = 'defender' and a = 'physical' then 3
      when v_pos = 'defender' and a = 'shooting' then -4
      when v_pos = 'goalkeeper' and a in ('defending', 'physical') then 4
      when v_pos = 'goalkeeper' and a in ('shooting', 'dribbling') then -8
      else 0 end;
    execute format($q$
      select coalesce(sum(case r.%1$I when 1 then 40 when 2 then 55 when 3 then 70 when 4 then 82 when 5 then 94 end), 0),
             count(r.%1$I)
      from public.ratings r
      where r.ratee_id = $1 and r.%1$I is not null
        and not (
          (select count(*) from public.ratings x where x.rater_id = r.rater_id and x.ratee_id = $1 and x.fair_play = 5) >= 3
          and (select count(*) from public.ratings y where y.rater_id = $1 and y.ratee_id = r.rater_id and y.fair_play = 5) >= 3
          and (select count(distinct z.rater_id) from public.ratings z where z.ratee_id = $1 and z.rater_id <> r.rater_id) < 2)
    $q$, a) into v_total, v_n using p_user;
    v_val := greatest(30, least(99, round(((v_base + v_nudge) * 5 + v_total) / (5 + v_n))::int));
    v_attrs := v_attrs || jsonb_build_object(a, v_val);
    v_sum := v_sum + v_val;
  end loop;

  select count(distinct rater_id) into v_raters from public.ratings
   where ratee_id = p_user and coalesce(pace, shooting, passing, dribbling, defending, physical) is not null;

  return jsonb_build_object('overall', round(v_sum / 6.0)::int, 'position', v_pos,
    'attrs', v_attrs, 'raters', v_raters);
end $$;
revoke execute on function public.player_card(uuid) from public, anon, authenticated;
grant execute on function public.player_card(uuid) to authenticated;

-- ---------------------------------------------------------------- account deletion
-- delete_account (0015) refuses while the user still organizes an upcoming match: they cancel
-- it first (players are notified and refunded). Past matches stay, anonymised.
create or replace function public.delete_account()
returns void language plpgsql security definer set search_path = public, auth as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;
  if exists (select 1 from public.matches where organizer_id = v_user and status in ('open', 'booking', 'confirmed')) then
    raise exception 'has_upcoming_matches';
  end if;

  update public.profiles
     set first_name = 'Silinmiş', last_name = 'Hesap',
         photo_path = null, position = null, positions = '{}', level = null,
         gender = 'undisclosed', marketing_consent = false,
         deleted_at = now()
   where id = v_user;

  -- Stop future obligations: give up seats that have not been played yet.
  update public.participants p
     set status = 'cancelled_refund'
    from public.matches m
   where p.match_id = m.id
     and p.user_id = v_user
     and p.status in ('held', 'reserved')
     and m.starts_at > now();

  delete from public.devices where user_id = v_user;
  delete from public.otp_attempts
   where phone = (select phone from auth.users where id = v_user);

  perform public.log_event(v_user, 'account_deleted');

  -- The auth row is NOT deleted: profiles.id cascades from it, and matches/participants/
  -- payments reference the profile. Instead the login is retired — the identity goes and the
  -- phone is replaced with a tombstone, which frees the real number for a fresh sign-up
  -- ("one account per phone number", SPEC §3) while the anonymised history stays intact.
  delete from auth.identities where user_id = v_user;
  update auth.users
     set phone = 'deleted:' || v_user::text,
         phone_confirmed_at = null,
         email = null,
         updated_at = now()
   where id = v_user;
  -- Revoke every session (refresh tokens cascade). Not banning: GoTrue answers /logout for a
  -- banned user with 500, and supabase-js then keeps the stored session on the device.
  delete from auth.sessions where user_id = v_user;
end $$;
