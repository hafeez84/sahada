-- "Saha ekle" requires the pitch's phone, verified by an SMS code (SPEC §4).
-- The pitch-phone-otp Edge Function sends/checks codes (Twilio Verify) and writes phone_otps with
-- the service role; add_pitch only accepts a phone this user verified in the last 30 minutes.

create table public.phone_otps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  phone text not null check (phone ~ '^\+90[0-9]{10}$'),
  sent_at timestamptz not null default now(),
  verified_at timestamptz,
  used_at timestamptz
);
create index on public.phone_otps (user_id, sent_at desc);
-- No policies: clients never read or write it; the Edge Function uses the service role.
alter table public.phone_otps enable row level security;

-- Pitches are no longer inserted directly by clients.
drop policy pitches_add on public.pitches;

create or replace function public.add_pitch(p_name text, p_district text, p_phone text, p_indoor boolean, p_lat float8, p_lng float8)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_city text;
  v_otp uuid;
  v_id uuid;
begin
  select city into v_city from public.profiles where id = v_user and deleted_at is null;
  if v_city is null then raise exception 'profile_required'; end if;
  if length(trim(coalesce(p_name, ''))) < 3 then raise exception 'invalid_name'; end if;
  if p_phone is null or p_phone !~ '^\+90[0-9]{10}$' then raise exception 'invalid_phone'; end if;
  if p_lat is null or p_lng is null then raise exception 'location_required'; end if;

  select id into v_otp from public.phone_otps
    where user_id = v_user and phone = p_phone and used_at is null and verified_at > now() - interval '30 minutes'
    order by verified_at desc limit 1 for update;
  if v_otp is null then raise exception 'phone_not_verified'; end if;
  update public.phone_otps set used_at = now() where id = v_otp;

  insert into public.pitches (name, district, phone, phone_source, phone_verified_at, indoor, city, lat, lng, created_by, status)
  values (trim(p_name), nullif(trim(coalesce(p_district, '')), ''), p_phone, 'user', now(), coalesce(p_indoor, false),
          v_city, p_lat, p_lng, v_user, 'pending')
  returning id into v_id;
  perform public.log_event(v_user, 'add_pitch', null, jsonb_build_object('pitch_id', v_id));
  return v_id;
end $$;
revoke execute on function public.add_pitch(text, text, text, boolean, float8, float8) from public, anon, authenticated;
grant execute on function public.add_pitch(text, text, text, boolean, float8, float8) to authenticated;
