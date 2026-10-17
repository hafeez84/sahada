-- "Canlı izle": a pitch's live camera stream (e.g. varsistemi.com), shown on pitch details. Verified
-- owners and admins set it; anyone who sees the pitch sees the link. Per-match replays would need a
-- partnership or API from the stream provider, so only the pitch-level link is stored.

alter table public.pitches add column live_url text
  check (live_url is null or (live_url ~ '^https://[^\s]+$' and char_length(live_url) <= 300));

-- pitch_json (0032) + liveUrl.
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
    'fieldLabels', to_jsonb(p.field_labels),
    'iOwn', exists (select 1 from public.pitch_owners o where o.pitch_id = p.id and o.user_id = auth.uid() and o.status = 'verified'),
    'liveUrl', p.live_url,
    'claimPending', exists (select 1 from public.pitch_owners o where o.pitch_id = p.id and o.user_id = auth.uid() and o.status = 'pending')
  )
$$;

create or replace function public.set_pitch_live_url(p_pitch_id uuid, p_url text)
returns void language plpgsql security definer set search_path = public as $$
declare v_url text := nullif(trim(p_url), '');
begin
  if not public.is_admin() and not exists (
    select 1 from public.pitch_owners where pitch_id = p_pitch_id and user_id = auth.uid() and status = 'verified') then
    raise exception 'not_owner';
  end if;
  if v_url is not null and (v_url !~ '^https://[^\s]+$' or char_length(v_url) > 300) then raise exception 'invalid_url'; end if;
  update public.pitches set live_url = v_url, updated_at = now() where id = p_pitch_id;
end $$;
revoke execute on function public.set_pitch_live_url(uuid, text) from public, anon, authenticated;
grant execute on function public.set_pitch_live_url(uuid, text) to authenticated;
