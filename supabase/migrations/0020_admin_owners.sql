-- Phase 9D/9E: admin review, owner claims, pitch reports, coverage.

-- ---------------------------------------------------------------- admin flag + profile guard
alter table public.profiles add column is_admin boolean not null default false;

-- Privileged columns can only change through security-definer functions (or the dashboard).
-- Inserts are covered too: a client creating its own profile gets the defaults, whatever it sends.
create or replace function public.profiles_guard() returns trigger
language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      new.trust := 'new'; new.is_admin := false; new.is_on_hold := false; new.is_banned := false;
      new.reliability := null; new.matches_played := 0; new.fair_play_avg := null; new.deleted_at := null;
    elsif new.trust is distinct from old.trust or new.is_on_hold is distinct from old.is_on_hold
       or new.is_banned is distinct from old.is_banned or new.reliability is distinct from old.reliability
       or new.matches_played is distinct from old.matches_played or new.fair_play_avg is distinct from old.fair_play_avg
       or new.is_admin is distinct from old.is_admin or new.deleted_at is distinct from old.deleted_at then
      raise exception 'not allowed';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists profiles_guard_insert on public.profiles;
create trigger profiles_guard_insert before insert on public.profiles
  for each row execute function public.profiles_guard();

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;
revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------- pitch reports ("bu saha kapandı / bilgi yanlış")
create table public.pitch_reports (
  id uuid primary key default gen_random_uuid(),
  pitch_id uuid not null references public.pitches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('closed', 'wrong_location', 'wrong_phone', 'not_a_pitch', 'duplicate', 'other')),
  details text check (char_length(details) <= 500),
  status text not null default 'open' check (status in ('open', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);
alter table public.pitch_reports enable row level security;

create or replace function public.report_pitch(p_pitch_id uuid, p_reason text, p_details text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and deleted_at is null) then raise exception 'profile_required'; end if;
  -- One open report per person per pitch; a second report updates it.
  update public.pitch_reports set reason = p_reason, details = nullif(trim(p_details), ''), created_at = now()
   where pitch_id = p_pitch_id and user_id = auth.uid() and status = 'open';
  if not found then
    insert into public.pitch_reports (pitch_id, user_id, reason, details)
    values (p_pitch_id, auth.uid(), p_reason, nullif(trim(p_details), ''));
  end if;
end $$;
revoke execute on function public.report_pitch(uuid, text, text) from public, anon, authenticated;
grant execute on function public.report_pitch(uuid, text, text) to authenticated;

-- ---------------------------------------------------------------- owner claims
alter table public.pitch_owners add column note text check (char_length(note) <= 300);

create or replace function public.claim_pitch(p_pitch_id uuid, p_note text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and deleted_at is null) then raise exception 'profile_required'; end if;
  if not exists (select 1 from public.pitches where id = p_pitch_id and status in ('approved', 'unverified', 'pending')) then
    raise exception 'pitch_not_available';
  end if;
  insert into public.pitch_owners (pitch_id, user_id, note) values (p_pitch_id, auth.uid(), nullif(trim(p_note), ''))
  on conflict (pitch_id, user_id) do update
    set note = excluded.note, created_at = now(),
        status = case when public.pitch_owners.status = 'verified' then 'verified' else 'pending' end;
end $$;
revoke execute on function public.claim_pitch(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_pitch(uuid, text) to authenticated;

/** Pitches I own or claimed, newest first. */
create or replace function public.my_pitches(p_lat float8, p_lng float8)
returns setof jsonb language sql stable security definer set search_path = public as $$
  select public.pitch_json(p, p_lat, p_lng) || jsonb_build_object('claimStatus', o.status)
  from public.pitch_owners o join public.pitches p on p.id = o.pitch_id
  where o.user_id = auth.uid() and o.status in ('pending', 'verified')
  order by o.created_at desc
$$;
revoke execute on function public.my_pitches(float8, float8) from public, anon, authenticated;
grant execute on function public.my_pitches(float8, float8) to authenticated;

-- Verified owners keep their pitch's details current; their phone is authoritative.
create or replace function public.update_owned_pitch(p_pitch_id uuid, p_phone text, p_pitch_count int,
  p_field_labels text[], p_indoor boolean, p_address text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.pitch_owners where pitch_id = p_pitch_id and user_id = auth.uid() and status = 'verified') then
    raise exception 'not_owner';
  end if;
  if p_phone is not null and p_phone !~ '^\+90[0-9]{10}$' then raise exception 'invalid_phone'; end if;
  if p_pitch_count not between 1 and 20 then raise exception 'invalid_pitch_count'; end if;
  if coalesce(array_length(p_field_labels, 1), 0) not in (0, p_pitch_count)
     or exists (select 1 from unnest(p_field_labels) l where char_length(trim(l)) not between 1 and 20)
     or (select count(distinct lower(trim(l))) from unnest(p_field_labels) l) <> coalesce(array_length(p_field_labels, 1), 0) then
    raise exception 'invalid_field_labels';
  end if;
  update public.pitches set
    phone = p_phone, phone_source = case when p_phone is null then null else 'owner' end,
    phone_verified_at = case when p_phone is null then null else now() end,
    pitch_count = p_pitch_count, field_labels = (select coalesce(array_agg(trim(l)), '{}') from unnest(p_field_labels) l),
    indoor = p_indoor, address = coalesce(nullif(trim(p_address), ''), address), updated_at = now()
  where id = p_pitch_id;
end $$;
revoke execute on function public.update_owned_pitch(uuid, text, int, text[], boolean, text) from public, anon, authenticated;
grant execute on function public.update_owned_pitch(uuid, text, int, text[], boolean, text) to authenticated;

-- ---------------------------------------------------------------- admin review
/** Everything waiting for a decision: added pitches, owner claims, open pitch reports. */
create or replace function public.admin_queue()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return jsonb_build_object(
    'pitches', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'city', p.city, 'district', p.district, 'phone', p.phone,
        'lat', p.lat, 'lng', p.lng, 'createdAt', p.created_at,
        'by', (select first_name || ' ' || left(last_name, 1) || '.' from public.profiles where id = p.created_by),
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
revoke execute on function public.admin_queue() from public, anon, authenticated;
grant execute on function public.admin_queue() to authenticated;

create or replace function public.admin_review_pitch(p_pitch_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  update public.pitches set status = case when p_approve then 'approved' else 'rejected' end,
         verified_at = case when p_approve then now() end, updated_at = now()
   where id = p_pitch_id and status = 'pending';
  if not found then raise exception 'not_pending'; end if;
end $$;
revoke execute on function public.admin_review_pitch(uuid, boolean) from public, anon, authenticated;
grant execute on function public.admin_review_pitch(uuid, boolean) to authenticated;

-- A verified owner also verifies the pitch itself (it exists, someone answers for it).
create or replace function public.admin_review_claim(p_pitch_id uuid, p_user_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  update public.pitch_owners set status = case when p_approve then 'verified' else 'rejected' end,
         verified_at = case when p_approve then now() end
   where pitch_id = p_pitch_id and user_id = p_user_id and status = 'pending';
  if not found then raise exception 'not_pending'; end if;
  if p_approve then
    update public.pitches set status = 'approved', verified_at = coalesce(verified_at, now()), updated_at = now()
     where id = p_pitch_id and status in ('pending', 'unverified', 'approved');
    perform public.notify(p_user_id, 'owner_verified', 'Saha sahipliğin onaylandı',
      'Artık sahanın bilgilerini düzenleyebilir ve saha sahibi olarak maç kurabilirsin.', jsonb_build_object('pitch_id', p_pitch_id));
  end if;
end $$;
revoke execute on function public.admin_review_claim(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.admin_review_claim(uuid, uuid, boolean) to authenticated;

-- "closed" / "not_a_pitch" resolved by an admin hides the pitch (rejected); other reasons are fixed by hand.
create or replace function public.admin_resolve_pitch_report(p_report_id uuid, p_action text)
returns void language plpgsql security definer set search_path = public as $$
declare v_pitch uuid;
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_action not in ('hide_pitch', 'resolved', 'dismissed') then raise exception 'invalid_action'; end if;
  select pitch_id into v_pitch from public.pitch_reports where id = p_report_id;
  if v_pitch is null then raise exception 'not_found'; end if;
  update public.pitch_reports set status = case when p_action = 'dismissed' then 'dismissed' else 'resolved' end
   where pitch_id = v_pitch and status = 'open';
  if p_action = 'hide_pitch' then
    update public.pitches set status = 'rejected', updated_at = now() where id = v_pitch;
  end if;
end $$;
revoke execute on function public.admin_resolve_pitch_report(uuid, text) from public, anon, authenticated;
grant execute on function public.admin_resolve_pitch_report(uuid, text) to authenticated;

-- ---------------------------------------------------------------- coverage (9E)
create or replace function public.admin_coverage()
returns setof jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return query
  select jsonb_build_object(
    'city', p.city,
    'pitches', count(*),
    'verified', count(*) filter (where p.status = 'approved' or p.verified_at is not null),
    'withPhone', count(*) filter (where p.phone is not null),
    'rated', count(*) filter (where p.rating_count > 0),
    'owned', count(*) filter (where exists (select 1 from public.pitch_owners o where o.pitch_id = p.id and o.status = 'verified')),
    'matches', (select count(*) from public.matches m join public.pitches q on q.id = m.pitch_id where q.city = p.city))
  from public.pitches p
  where p.status in ('approved', 'unverified')
  group by p.city
  order by count(*) desc;
end $$;
revoke execute on function public.admin_coverage() from public, anon, authenticated;
grant execute on function public.admin_coverage() to authenticated;

-- ---------------------------------------------------------------- pitch_json: ownership flags
create or replace function public.pitch_json(p public.pitches, p_lat float8, p_lng float8)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', p.id, 'name', p.name, 'city', p.city, 'district', p.district, 'address', p.address,
    'indoor', p.indoor, 'isPartner', p.is_partner, 'pitchCount', p.pitch_count,
    'phone', p.phone, 'phoneVerified', p.phone_verified_at is not null or p.phone_source = 'owner',
    'lat', p.lat, 'lng', p.lng,
    'distanceKm', round((public.haversine_m(p_lat, p_lng, p.lat, p.lng) / 1000.0)::numeric, 1),
    'verified', p.status = 'approved' or p.verified_at is not null,
    'pending', p.status = 'pending',
    'ratingAvg', p.rating_avg, 'ratingCount', p.rating_count,
    'fieldLabels', to_jsonb(p.field_labels),
    'iOwn', exists (select 1 from public.pitch_owners o where o.pitch_id = p.id and o.user_id = auth.uid() and o.status = 'verified'),
    'claimPending', exists (select 1 from public.pitch_owners o where o.pitch_id = p.id and o.user_id = auth.uid() and o.status = 'pending')
  )
$$;
