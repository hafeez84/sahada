-- Phase 10f: "Oyunda": the games a player plays and their account names, shown on the profile to
-- every signed-in user (blocks respected by public_profile). Players write their own row (RLS
-- profiles_self_update); these checks are the only gate, so they hold the whole rule.

create or replace function public.gamer_tags_ok(p jsonb)
returns boolean language sql immutable as $$
  select jsonb_typeof(p) = 'object' and not exists (
    select 1 from jsonb_each(p) e
    where e.key not in ('psn', 'xbox', 'steam', 'ea', 'riot', 'epic', 'konami')
       or jsonb_typeof(e.value) <> 'string'
       or char_length(e.value #>> '{}') not between 2 and 40
       or (e.value #>> '{}') ~ '[[:cntrl:]]')
$$;

alter table public.profiles
  add column games text[] not null default '{}'
    check (cardinality(games) <= 8 and games <@ array['eafc', 'efootball', 'valorant', 'cs2', 'lol', 'pubgm', 'fortnite', 'rocketleague']),
  add column gamer_tags jsonb not null default '{}' check (public.gamer_tags_ok(gamer_tags));

-- public_profile (0047) + games and account names.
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
    'positions', v_p.positions, 'city', v_p.city, 'photoPath', v_p.photo_path, 'avatar', v_p.avatar,
    'joinedAt', v_p.created_at, 'verified', v_p.trust <> 'new',
    'matchesPlayed', v_p.matches_played,
    'organizedCount', (select count(*)::int from public.matches where organizer_id = v_p.id and status = 'played'),
    'mvpCount', public.mvp_count(v_p.id),
    'fairPlayAvg', v_p.fair_play_avg,
    'card', public.player_card(v_p.id),
    'games', to_jsonb(v_p.games), 'gamerTags', v_p.gamer_tags);
end $$;
