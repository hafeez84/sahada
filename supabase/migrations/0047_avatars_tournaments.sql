-- Phase 10b (decided 2026-10-17).
-- 1. "Efsane hareketler" avatars: an optional illustrated card picture (bundled in the app, so only
--    the key is stored). The profile photo stays and still counts for "verified" (0030).
-- 2. Sahada Kupası v1: admins create a cup at a partner pitch with a non-cash prize; crew owners
--    register their crew; the day runs at the pitch and an admin records champion and runner-up.
--    ponytail: no in-app bracket or scores; add them once a few cups have run.

-- ---------------------------------------------------------------- avatars
alter table public.profiles add column avatar text
  check (avatar in ('bicycle', 'panenka', 'rabona', 'header', 'keeper', 'freekick', 'tackle', 'kneeslide'));

-- public_profile (0040) + avatar.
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
    'card', public.player_card(v_p.id));
end $$;

-- match_json (0046) + each player's avatar.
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
    'participants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', part.id,
        'person', jsonb_build_object('id', pr.id, 'firstName', pr.first_name, 'lastName', pr.last_name, 'verified', pr.trust <> 'new',
          'age', extract(year from now())::int - pr.birth_year, 'positions', pr.positions, 'avatar', pr.avatar),
        'status', part.status, 'isOrganizer', part.is_organizer, 'cashCollected', part.cash_collected,
        'team', part.team, 'bench', part.bench
      ) order by part.is_organizer desc, part.created_at, part.id)
      from public.participants part join public.profiles pr on pr.id = part.user_id
      where part.match_id = p_match.id and part.status in ('held', 'reserved', 'checked_in', 'no_show')
    ), '[]'::jsonb)
  )
$$;

-- ---------------------------------------------------------------- tournaments
create table public.tournaments (
  id uuid primary key default gen_random_uuid(),
  pitch_id uuid not null references public.pitches(id),
  city text not null,
  title text not null check (char_length(btrim(title)) between 3 and 60),
  starts_at timestamptz not null,
  format match_format_t not null,
  team_count smallint not null check (team_count in (4, 8)),
  registration_deadline timestamptz not null check (registration_deadline <= starts_at),
  -- Non-cash only for now (jerseys, free pitch hours); cash prizes need the company and a finance plan.
  prize text not null check (char_length(btrim(prize)) between 1 and 200),
  status text not null default 'open' check (status in ('open', 'closed', 'finished', 'cancelled')),
  champion_crew_id uuid references public.crews(id) on delete set null,
  runner_up_crew_id uuid references public.crews(id) on delete set null,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);
create table public.tournament_teams (
  tournament_id uuid not null references public.tournaments(id) on delete cascade,
  crew_id uuid not null references public.crews(id) on delete cascade,
  registered_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  primary key (tournament_id, crew_id)
);
-- No policies: reads and writes go through the functions below.
alter table public.tournaments enable row level security;
alter table public.tournament_teams enable row level security;

-- Players per side: 5v5 → 5. A crew needs at least that many members to register.
create or replace function public.side_size(p_format match_format_t) returns int
language sql immutable as $$ select substr(p_format::text, 1, 1)::int $$;

create or replace function public.crew_size(p_crew uuid) returns int
language sql stable security definer set search_path = public as $$
  select count(*)::int from public.crew_members where crew_id = p_crew
$$;
revoke execute on function public.crew_size(uuid) from public, anon, authenticated;

create or replace function public.tournament_json(t public.tournaments)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', t.id, 'title', t.title, 'startsAt', t.starts_at, 'format', t.format, 'teamCount', t.team_count,
    'registrationDeadline', t.registration_deadline, 'prize', t.prize, 'status', t.status,
    'pitch', (select jsonb_build_object('id', p.id, 'name', p.name, 'district', p.district, 'city', p.city)
              from public.pitches p where p.id = t.pitch_id),
    'champion', (select jsonb_build_object('id', c.id, 'name', c.name) from public.crews c where c.id = t.champion_crew_id),
    'runnerUp', (select jsonb_build_object('id', c.id, 'name', c.name) from public.crews c where c.id = t.runner_up_crew_id),
    'teams', coalesce((
      select jsonb_agg(jsonb_build_object('crewId', c.id, 'name', c.name, 'members', public.crew_size(c.id),
               'mine', exists (select 1 from public.crew_members m where m.crew_id = c.id and m.user_id = auth.uid()))
             order by tt.created_at)
      from public.tournament_teams tt join public.crews c on c.id = tt.crew_id
      where tt.tournament_id = t.id), '[]'::jsonb))
$$;
revoke execute on function public.tournament_json(public.tournaments) from public, anon, authenticated;

-- Everyone in the cup's crews hears about it (rows are pushed like every notification, 0036).
create or replace function public.notify_tournament(t public.tournaments, p_type text, p_title text, p_body text, p_crew uuid default null)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications (user_id, type, title, body, data)
  select distinct m.user_id, p_type, p_title, p_body, jsonb_build_object('tournament_id', t.id)
  from public.tournament_teams tt join public.crew_members m on m.crew_id = tt.crew_id
  join public.profiles pr on pr.id = m.user_id and pr.deleted_at is null
  where tt.tournament_id = t.id and (p_crew is null or tt.crew_id = p_crew)
$$;
revoke execute on function public.notify_tournament(public.tournaments, text, text, text, uuid) from public, anon, authenticated;

create or replace function public.admin_create_tournament(p_pitch_id uuid, p_title text, p_starts_at timestamptz,
  p_format match_format_t, p_team_count int, p_registration_deadline timestamptz, p_prize text)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_city text; v_id uuid;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  select city into v_city from public.pitches where id = p_pitch_id and is_partner and status = 'approved';
  if v_city is null then raise exception 'pitch_not_partner'; end if;
  if p_starts_at <= now() then raise exception 'starts_in_past'; end if;
  if p_registration_deadline <= now() or p_registration_deadline > p_starts_at then raise exception 'invalid_deadline'; end if;
  if p_team_count not in (4, 8) then raise exception 'invalid_team_count'; end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 3 and 60 then raise exception 'invalid_title'; end if;
  if char_length(btrim(coalesce(p_prize, ''))) not between 1 and 200 then raise exception 'invalid_prize'; end if;
  insert into public.tournaments (pitch_id, city, title, starts_at, format, team_count, registration_deadline, prize, created_by)
  values (p_pitch_id, v_city, btrim(p_title), p_starts_at, p_format, p_team_count, p_registration_deadline, btrim(p_prize), auth.uid())
  returning id into v_id;
  return v_id;
end $$;

create or replace function public.register_crew(p_tournament_id uuid, p_crew_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_t public.tournaments; v_prof public.profiles; v_n int;
begin
  select * into v_prof from public.profiles where id = auth.uid();
  if v_prof.id is null or v_prof.deleted_at is not null then raise exception 'profile_required'; end if;
  if v_prof.is_on_hold or v_prof.is_banned then raise exception 'account_on_hold'; end if;
  select * into v_t from public.tournaments where id = p_tournament_id for update;
  if v_t.id is null then raise exception 'not_found'; end if;
  if v_t.status <> 'open' then raise exception 'tournament_full'; end if;
  if now() > v_t.registration_deadline then raise exception 'registration_closed'; end if;
  if not exists (select 1 from public.crews where id = p_crew_id and owner_id = auth.uid()) then raise exception 'not_crew_owner'; end if;
  if public.crew_size(p_crew_id) < public.side_size(v_t.format) then raise exception 'crew_too_small'; end if;
  if exists (select 1 from public.tournament_teams where tournament_id = v_t.id and crew_id = p_crew_id) then
    raise exception 'already_registered';
  end if;
  insert into public.tournament_teams (tournament_id, crew_id, registered_by) values (v_t.id, p_crew_id, auth.uid());
  select count(*) into v_n from public.tournament_teams where tournament_id = v_t.id;
  if v_n >= v_t.team_count then update public.tournaments set status = 'closed' where id = v_t.id; end if;
  perform public.notify_tournament(v_t, 'tournament_registered', 'Ekibin Kupa''ya kaydoldu',
    format('%s · %s', v_t.title, to_char(v_t.starts_at at time zone 'Europe/Istanbul', 'DD.MM HH24:MI')), p_crew_id);
end $$;

create or replace function public.withdraw_crew(p_tournament_id uuid, p_crew_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_t public.tournaments;
begin
  select * into v_t from public.tournaments where id = p_tournament_id for update;
  if v_t.id is null then raise exception 'not_found'; end if;
  if not exists (select 1 from public.crews where id = p_crew_id and owner_id = auth.uid()) then raise exception 'not_crew_owner'; end if;
  if v_t.status not in ('open', 'closed') or now() > v_t.registration_deadline then raise exception 'registration_closed'; end if;
  delete from public.tournament_teams where tournament_id = v_t.id and crew_id = p_crew_id;
  if not found then raise exception 'not_registered'; end if;
  update public.tournaments set status = 'open' where id = v_t.id and status = 'closed';
end $$;

create or replace function public.admin_finish_tournament(p_tournament_id uuid, p_champion uuid, p_runner_up uuid default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_t public.tournaments;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  select * into v_t from public.tournaments where id = p_tournament_id for update;
  if v_t.id is null or v_t.status not in ('open', 'closed') then raise exception 'not_finishable'; end if;
  if now() < v_t.starts_at then raise exception 'not_started'; end if;
  if p_champion is not distinct from p_runner_up
     or not exists (select 1 from public.tournament_teams where tournament_id = v_t.id and crew_id = p_champion)
     or (p_runner_up is not null and not exists (select 1 from public.tournament_teams where tournament_id = v_t.id and crew_id = p_runner_up)) then
    raise exception 'invalid_result';
  end if;
  update public.tournaments set status = 'finished', champion_crew_id = p_champion, runner_up_crew_id = p_runner_up where id = v_t.id;
  perform public.notify_tournament(v_t, 'tournament_finished', format('%s sonuçlandı', v_t.title),
    format('Şampiyon: %s', (select name from public.crews where id = p_champion)));
end $$;

create or replace function public.admin_cancel_tournament(p_tournament_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_t public.tournaments;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  select * into v_t from public.tournaments where id = p_tournament_id for update;
  if v_t.id is null or v_t.status not in ('open', 'closed') then raise exception 'not_cancellable'; end if;
  update public.tournaments set status = 'cancelled' where id = v_t.id;
  perform public.notify_tournament(v_t, 'tournament_cancelled', 'Kupa iptal edildi', v_t.title);
end $$;

-- My city's cups: upcoming ones and those finished in the last 30 days, soonest first.
create or replace function public.list_tournaments()
returns setof jsonb language sql stable security definer set search_path = public as $$
  select public.tournament_json(t) from public.tournaments t
  join public.profiles me on me.id = auth.uid()
  where t.city = me.city and t.status <> 'cancelled' and t.starts_at > now() - interval '30 days'
  order by (t.status = 'finished'), t.starts_at
$$;

-- One cup, plus the crews I own and whether each may register (size, not yet in).
create or replace function public.get_tournament(p_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select public.tournament_json(t) || jsonb_build_object('myCrews', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'members', public.crew_size(c.id),
               'registered', exists (select 1 from public.tournament_teams tt where tt.tournament_id = t.id and tt.crew_id = c.id),
               'bigEnough', public.crew_size(c.id) >= public.side_size(t.format)) order by c.created_at)
      from public.crews c where c.owner_id = auth.uid()), '[]'::jsonb))
  from public.tournaments t where t.id = p_id
$$;

do $$
declare f text;
begin
  foreach f in array array['admin_create_tournament(uuid, text, timestamptz, match_format_t, int, timestamptz, text)',
    'register_crew(uuid, uuid)', 'withdraw_crew(uuid, uuid)', 'admin_finish_tournament(uuid, uuid, uuid)',
    'admin_cancel_tournament(uuid)', 'list_tournaments()', 'get_tournament(uuid)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;

-- push_notifications (0036): cup notifications carry the cup id where match ones carry the match id;
-- the app routes by type (tournament_* → /tournament/{id}).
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
               'data', jsonb_build_object('type', n.type, 'matchId', coalesce(n.data ->> 'match_id', n.data ->> 'tournament_id'), 'id', n.id)) as msg,
             (row_number() over () - 1) / 100 as chunk
      from new_rows n
      join public.profiles pr on pr.id = n.user_id and pr.deleted_at is null
      join public.devices d on d.user_id = n.user_id and d.push_token is not null
      where (n.type not in ('match_soon', 'checkin_open') or pr.push_reminders)
        and (n.type not in ('fav_match', 'seat_left') or pr.push_nearby)) m
    group by m.chunk
  loop
    perform net.http_post(url := 'https://exp.host/--/api/v2/push/send', body := v_batch, headers := v_headers);
  end loop;
  update public.notifications set sent_at = now() where id in (select id from new_rows);
  return null;
end $$;
