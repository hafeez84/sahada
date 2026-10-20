-- Google's rating (0057) in the pitch and match JSON; the app shows it until our players rate the pitch.
-- Apply after 0056 (match_json below is 0056's plus two keys).

-- pitch_json (0051) + googleRating / googleRatingCount.
create or replace function public.pitch_json(p public.pitches, p_lat float8, p_lng float8)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'name', p.name, 'city', p.city, 'district', p.district, 'address', p.address,
    'indoor', p.indoor, 'isPartner', p.is_partner, 'isPublic', p.is_public, 'pitchCount', p.pitch_count,
    'phone', p.phone, 'phoneVerified', p.phone_verified_at is not null or p.phone_source = 'owner',
    'lat', p.lat, 'lng', p.lng,
    'distanceKm', round((public.haversine_m(p_lat, p_lng, p.lat, p.lng) / 1000.0)::numeric, 1),
    'verified', p.status = 'approved' or p.verified_at is not null,
    'pending', p.status = 'pending',
    'ratingAvg', p.rating_avg, 'ratingCount', p.rating_count,
    'googleRating', p.google_rating, 'googleRatingCount', p.google_rating_count,
    'fieldLabels', to_jsonb(p.field_labels),
    'iOwn', exists (select 1 from public.pitch_owners o where o.pitch_id = p.id and o.user_id = auth.uid() and o.status = 'verified'),
    'liveUrl', p.live_url,
    'amenities', to_jsonb(p.amenities),
    'claimPending', exists (select 1 from public.pitch_owners o where o.pitch_id = p.id and o.user_id = auth.uid() and o.status = 'pending')
  )
$$;

-- match_json (0056) + googleRating / googleRatingCount on the pitch.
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
