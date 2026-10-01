-- Phase 9C: pitch rating/verification on the match screen, and phone corrections from organizers.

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
        'ratingAvg', pt.rating_avg, 'ratingCount', pt.rating_count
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
        'id', part.id,
        'person', jsonb_build_object('id', pr.id, 'firstName', pr.first_name, 'lastName', pr.last_name, 'verified', pr.trust <> 'new'),
        'status', part.status, 'isOrganizer', part.is_organizer, 'cashCollected', part.cash_collected
      ) order by part.is_organizer desc, part.created_at, part.id)
      from public.participants part join public.profiles pr on pr.id = part.user_id
      where part.match_id = p_match.id and part.status in ('held', 'reserved', 'checked_in', 'no_show')
    ), '[]'::jsonb)
  )
$$;

-- Organizers call the pitch in the booking step; when the number is wrong they enter the right one.
-- The pitch phone switches to the latest organizer correction; it counts as verified once two
-- different organizers have entered the same number. An owner-set phone is never overridden.
create table public.pitch_phone_suggestions (
  pitch_id uuid not null references public.pitches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  phone text not null check (phone ~ '^\+90[0-9]{10}$'),
  created_at timestamptz not null default now(),
  primary key (pitch_id, user_id)
);
alter table public.pitch_phone_suggestions enable row level security;

create or replace function public.suggest_pitch_phone(p_match_id uuid, p_phone text)
returns void language plpgsql security definer set search_path = public as $$
declare v_m public.matches;
begin
  select * into v_m from public.matches where id = p_match_id;
  if v_m.id is null or v_m.organizer_id <> auth.uid() then raise exception 'not_organizer'; end if;
  if p_phone !~ '^\+90[0-9]{10}$' then raise exception 'invalid_phone'; end if;
  insert into public.pitch_phone_suggestions (pitch_id, user_id, phone) values (v_m.pitch_id, auth.uid(), p_phone)
  on conflict (pitch_id, user_id) do update set phone = excluded.phone, created_at = now();
  update public.pitches p
     set phone = p_phone, phone_source = 'organizer', updated_at = now(),
         phone_verified_at = case
           when (select count(*) from public.pitch_phone_suggestions s where s.pitch_id = p.id and s.phone = p_phone) >= 2
           then coalesce(p.phone_verified_at, now()) else null end
   where p.id = v_m.pitch_id and coalesce(p.phone_source, '') <> 'owner';
end $$;
revoke execute on function public.suggest_pitch_phone(uuid, text) from public, anon, authenticated;
grant execute on function public.suggest_pitch_phone(uuid, text) to authenticated;
