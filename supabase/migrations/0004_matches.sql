-- Sahada 0004_matches.sql
-- Phase 3: read-side RPCs for pitches, explore, map and match detail.
-- create_match() and reserve_seat() already exist (0001_init.sql); this migration only adds reads.

-- ---------------------------------------------------------------- match_json
-- Builds one match, shaped exactly like apps/mobile/src/lib/types.ts `Match` (camelCase keys),
-- so the client can pass an RPC row straight into MatchCard / MatchDetail. Internal helper: not
-- callable by clients directly (see revoke below), used by list_matches/get_match/get_match_by_code.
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
        'phone', pt.phone, 'lat', pt.lat, 'lng', pt.lng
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
    'participants', coalesce((
      select jsonb_agg(jsonb_build_object(
        'person', jsonb_build_object('id', pr.id, 'firstName', pr.first_name, 'lastName', pr.last_name, 'verified', pr.trust <> 'new'),
        'status', part.status, 'isOrganizer', part.is_organizer, 'cashCollected', part.cash_collected
      ) order by part.created_at)
      from public.participants part join public.profiles pr on pr.id = part.user_id
      where part.match_id = p_match.id and part.status in ('held', 'reserved', 'checked_in')
    ), '[]'::jsonb)
  )
$$;

-- ---------------------------------------------------------------- list_matches
-- Future open/booking/confirmed matches near (p_lat, p_lng), nearest first.
-- Exclusions (SPEC §4): matches from a blocked/blocking organizer, and women-only matches unless
-- the caller is female. These are presentation-level only — matches RLS stays `using (true)`
-- because reserve_seat() enforces both at the point that actually matters (joining). A determined
-- client could still read an excluded row by id/share_code; closing that belongs to the Phase 7
-- trust pass, not this one.
create or replace function public.list_matches(
  p_lat float8, p_lng float8,
  p_from timestamptz default null,
  p_to timestamptz default null,
  p_format match_format_t default null,
  p_max_distance_km numeric default null,
  p_level level_t default null,
  p_women_only boolean default false,
  p_near_threshold boolean default false,
  p_partner_only boolean default false
) returns setof jsonb
language sql stable security definer set search_path = public as $$
  select public.match_json(m, p_lat, p_lng)
  from public.matches m
  join public.pitches pt on pt.id = m.pitch_id
  join public.profiles caller on caller.id = auth.uid()
  where m.status in ('open', 'booking', 'confirmed')
    and m.starts_at > now()
    and (p_from is null or m.starts_at >= p_from)
    and (p_to is null or m.starts_at <= p_to)
    and (p_format is null or m.format = p_format)
    and (p_max_distance_km is null or public.haversine_m(p_lat, p_lng, pt.lat, pt.lng) <= p_max_distance_km * 1000)
    and (p_level is null or m.level is null or m.level = p_level)
    and (not p_women_only or m.women_only)
    and (not p_partner_only or pt.is_partner)
    and (not p_near_threshold or (m.min_players - public.seats_confirmed(m.id)) <= 1)
    and (not m.women_only or caller.gender = 'female')
    and not exists (
      select 1 from public.blocks b
      where (b.blocker_id = auth.uid() and b.blocked_id = m.organizer_id)
         or (b.blocker_id = m.organizer_id and b.blocked_id = auth.uid())
    )
  order by public.haversine_m(p_lat, p_lng, pt.lat, pt.lng) asc
$$;

-- ---------------------------------------------------------------- get_match / get_match_by_code
-- Single-match reads for MatchDetail and the /m/{code} share link. Unlike list_matches these do
-- not apply the block/women-only exclusions — same documented gap as above: a shared link or a
-- known id already bypasses list-level filtering today.
create or replace function public.get_match(p_match_id uuid, p_lat float8, p_lng float8)
returns jsonb language sql stable security definer set search_path = public as $$
  select public.match_json(m, p_lat, p_lng) from public.matches m where m.id = p_match_id
$$;

create or replace function public.get_match_by_code(p_code text, p_lat float8, p_lng float8)
returns jsonb language sql stable security definer set search_path = public as $$
  select public.match_json(m, p_lat, p_lng) from public.matches m where m.share_code = upper(p_code)
$$;

-- ---------------------------------------------------------------- grants
revoke execute on function public.match_json(public.matches, float8, float8) from public, anon, authenticated;
grant execute on function public.list_matches(float8, float8, timestamptz, timestamptz, match_format_t, numeric, level_t, boolean, boolean, boolean) to authenticated;
grant execute on function public.get_match(uuid, float8, float8) to authenticated;
grant execute on function public.get_match_by_code(text, float8, float8) to authenticated;

-- MatchDetail subscribes to participant changes for the match it is showing (join/cancel/check-in).
alter publication supabase_realtime add table public.participants;
