-- MVP votes after a played match, and a public player profile other users can open (2026-10-10).

-- ---------------------------------------------------------------- MVP
-- One vote per checked-in player per match, for another checked-in player. Most votes = the match's
-- MVP (ties: every tied player). Written only through submit_ratings.
create table public.match_mvp_votes (
  match_id uuid not null references public.matches(id) on delete cascade,
  voter_id uuid not null references public.profiles(id),
  player_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  primary key (match_id, voter_id),
  check (voter_id <> player_id)
);
create index on public.match_mvp_votes (player_id);
alter table public.match_mvp_votes enable row level security;

create or replace function public.mvp_count(p_user uuid)
returns int language sql stable security definer set search_path = public as $$
  select count(*)::int from (
    select match_id, player_id, count(*) as n, max(count(*)) over (partition by match_id) as top
    from public.match_mvp_votes
    where match_id in (select match_id from public.match_mvp_votes where player_id = p_user)
    group by match_id, player_id
  ) t
  where t.player_id = p_user and t.n = t.top
$$;
revoke execute on function public.mvp_count(uuid) from public, anon, authenticated;

-- submit_ratings (0033) + an optional MVP vote.
drop function public.submit_ratings(uuid, jsonb);
create function public.submit_ratings(p_match_id uuid, p_ratings jsonb, p_mvp uuid default null)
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

  if p_mvp is not null then
    if p_mvp = v_user or not exists (select 1 from public.participants
        where match_id = p_match_id and user_id = p_mvp and status = 'checked_in') then
      raise exception 'invalid_mvp';
    end if;
    insert into public.match_mvp_votes (match_id, voter_id, player_id) values (p_match_id, v_user, p_mvp)
    on conflict (match_id, voter_id) do update set player_id = excluded.player_id, created_at = now();
  end if;

  perform public.log_event(v_user, 'submit_ratings', p_match_id);
end $$;
revoke execute on function public.submit_ratings(uuid, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.submit_ratings(uuid, jsonb, uuid) to authenticated;

-- ---------------------------------------------------------------- public profile
-- What any signed-in player may see about another: short name (surname initial only, SPEC §3),
-- age (never the birth year), positions, city, join date, card and counters. No phone, no photo
-- path of deleted users; blocked pairs see nothing.
create or replace function public.public_profile(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare v_p public.profiles;
begin
  select * into v_p from public.profiles where id = p_user and deleted_at is null;
  if v_p.id is null then return null; end if;
  if exists (select 1 from public.blocks b where (b.blocker_id = auth.uid() and b.blocked_id = p_user)
                                              or (b.blocker_id = p_user and b.blocked_id = auth.uid())) then
    raise exception 'blocked';
  end if;
  return jsonb_build_object(
    'id', v_p.id, 'firstName', v_p.first_name, 'lastName', left(v_p.last_name, 1),
    'age', extract(year from now())::int - v_p.birth_year,
    'positions', v_p.positions, 'city', v_p.city, 'photoPath', v_p.photo_path,
    'joinedAt', v_p.created_at, 'verified', v_p.trust <> 'new',
    'matchesPlayed', v_p.matches_played,
    'organizedCount', (select count(*)::int from public.matches where organizer_id = v_p.id and status = 'played'),
    'mvpCount', public.mvp_count(v_p.id),
    'fairPlayAvg', v_p.fair_play_avg,
    'card', public.player_card(v_p.id));
end $$;
revoke execute on function public.public_profile(uuid) from public, anon, authenticated;
grant execute on function public.public_profile(uuid) to authenticated;
