-- pitch-phone-otp moves to Vonage Verify (the same provider as sign-in SMS): a check needs the
-- request_id returned by the send. Admin queue: the adder's phone, so admins can call to verify.

alter table public.phone_otps add column provider_ref text;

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
      order by r.created_at) from public.pitch_reports r join public.pitches p on p.id = r.pitch_id where r.status = 'open'), '[]')
  );
end $$;
