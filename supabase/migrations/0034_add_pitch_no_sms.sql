-- "Saha ekle" no longer SMS-verifies the pitch's phone: the adder's own number is already verified
-- at sign-in, and admins call the pitch before approving. The phone is still required unless the
-- pitch is public; it's stored unverified (phone_verified_at stays null). The code log goes in 0035.

create or replace function public.add_pitch(p_name text, p_district text, p_address text, p_phone text,
  p_indoor boolean, p_is_public boolean, p_lat float8, p_lng float8)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_city text;
  v_id uuid;
  v_phone text := nullif(trim(coalesce(p_phone, '')), '');
begin
  select city into v_city from public.profiles where id = v_user and deleted_at is null;
  if v_city is null then raise exception 'profile_required'; end if;
  if length(trim(coalesce(p_name, ''))) < 3 then raise exception 'invalid_name'; end if;
  if p_lat is null or p_lng is null or p_lat not between 35 and 43 or p_lng not between 25 and 45 then
    raise exception 'location_required';  -- Türkiye's bounding box
  end if;
  if v_phone is null and not coalesce(p_is_public, false) then raise exception 'invalid_phone'; end if;
  if v_phone is not null and v_phone !~ '^\+90[0-9]{10}$' then raise exception 'invalid_phone'; end if;

  insert into public.pitches (name, district, address, phone, phone_source, indoor, is_public,
                              city, lat, lng, created_by, status)
  values (trim(p_name), nullif(trim(coalesce(p_district, '')), ''), nullif(trim(coalesce(p_address, '')), ''),
          v_phone, case when v_phone is null then null else 'user' end,
          coalesce(p_indoor, false), coalesce(p_is_public, false), v_city, p_lat, p_lng, v_user, 'pending')
  returning id into v_id;
  perform public.log_event(v_user, 'add_pitch', null, jsonb_build_object('pitch_id', v_id));
  return v_id;
end $$;
