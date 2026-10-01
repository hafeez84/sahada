-- Phase 9A: pitch catalogue for all of Türkiye (see docs/BUILD_PLAN.md Phase 9).
-- Imported pitches (Overture/OSM) are `unverified`: visible and usable right away, labelled in the app.

create extension if not exists pg_trgm with schema extensions;

alter table public.pitches
  add column source text not null default 'user' check (source in ('overture', 'osm', 'user', 'owner')),
  add column source_ref text,
  add column source_confidence real,
  add column verified_at timestamptz,
  add column phone_source text check (phone_source in ('overture', 'osm', 'user', 'organizer', 'owner')),
  add column phone_verified_at timestamptz,
  add column google_place_id text,
  add column rating_avg numeric(2, 1),
  add column rating_count int not null default 0,
  -- Names the owner gives the fields ("Saha 1", "A", "Kapalı"); empty = "Saha 1…pitch_count".
  add column field_labels text[] not null default '{}',
  add column updated_at timestamptz not null default now(),
  -- Re-imports update the same row instead of duplicating it.
  add constraint pitches_source_ref_key unique (source, source_ref);

alter table public.pitches drop constraint pitches_status_check;
alter table public.pitches add constraint pitches_status_check
  check (status in ('pending', 'unverified', 'approved', 'rejected'));

create index pitches_name_trgm on public.pitches using gin (lower(name) extensions.gin_trgm_ops);
create index pitches_city on public.pitches (city) where status in ('approved', 'unverified');

drop policy pitches_read on public.pitches;
create policy pitches_read on public.pitches for select to authenticated
  using (status in ('approved', 'unverified') or created_by = auth.uid());

alter table public.matches add column field_label text;

-- ---------------------------------------------------------------- pitch ratings (after a played match)
create table public.pitch_ratings (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  pitch_id uuid not null references public.pitches(id) on delete cascade,
  rater_id uuid not null references public.profiles(id),
  overall smallint not null check (overall between 1 and 5),
  surface smallint check (surface between 1 and 5),
  facilities smallint check (facilities between 1 and 5),
  info_accurate boolean,
  created_at timestamptz not null default now(),
  unique (match_id, rater_id)
);
alter table public.pitch_ratings enable row level security;
create policy pitch_ratings_self_read on public.pitch_ratings for select to authenticated using (rater_id = auth.uid());

create or replace function public.pitch_ratings_aggregate() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_pitch uuid := coalesce(new.pitch_id, old.pitch_id);
begin
  update public.pitches p
     set rating_avg = (select round(avg(overall)::numeric, 1) from public.pitch_ratings where pitch_id = v_pitch),
         rating_count = (select count(*) from public.pitch_ratings where pitch_id = v_pitch),
         updated_at = now()
   where p.id = v_pitch;
  return null;
end $$;
create trigger pitch_ratings_aggregate after insert or update or delete on public.pitch_ratings
  for each row execute function public.pitch_ratings_aggregate();
revoke execute on function public.pitch_ratings_aggregate() from public, anon, authenticated;

-- Same window and "you were there" rule as player ratings (submit_ratings). Re-rating overwrites.
create or replace function public.rate_pitch(p_match_id uuid, p_overall int, p_surface int default null,
  p_facilities int default null, p_info_accurate boolean default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_m public.matches;
begin
  select * into v_m from public.matches where id = p_match_id;
  if v_m.id is null then raise exception 'match_not_found'; end if;
  if v_m.status <> 'played' then raise exception 'not_played'; end if;
  if now() > v_m.ends_at + make_interval(hours => public.cfg_int('rating_window_hours')) then
    raise exception 'rating_window_closed';
  end if;
  if not exists (select 1 from public.participants where match_id = p_match_id and user_id = auth.uid() and status = 'checked_in') then
    raise exception 'not_checked_in';
  end if;
  insert into public.pitch_ratings (match_id, pitch_id, rater_id, overall, surface, facilities, info_accurate)
  values (p_match_id, v_m.pitch_id, auth.uid(), p_overall, p_surface, p_facilities, p_info_accurate)
  on conflict (match_id, rater_id) do update
    set overall = excluded.overall, surface = excluded.surface,
        facilities = excluded.facilities, info_accurate = excluded.info_accurate;
end $$;
revoke execute on function public.rate_pitch(uuid, int, int, int, boolean) from public, anon, authenticated;
grant execute on function public.rate_pitch(uuid, int, int, int, boolean) to authenticated;

-- ---------------------------------------------------------------- pitch owners (claims, Phase 9D)
create table public.pitch_owners (
  pitch_id uuid not null references public.pitches(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'verified', 'rejected')),
  created_at timestamptz not null default now(),
  verified_at timestamptz,
  primary key (pitch_id, user_id)
);
alter table public.pitch_owners enable row level security;
create policy pitch_owners_self_read on public.pitch_owners for select to authenticated using (user_id = auth.uid());

-- ---------------------------------------------------------------- create_match: unverified pitches are usable
create or replace function public.create_match(
  p_pitch_id uuid,
  p_starts_at timestamptz,
  p_format match_format_t,
  p_pitch_price_kurus int,
  p_duration_minutes int default 60,
  p_min_players int default null,
  p_deadline_hours int default 3,
  p_women_only boolean default false,
  p_level level_t default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_prof public.profiles;
  v_cap int := case p_format when '5v5' then 10 when '6v6' then 12 when '7v7' then 14 else 16 end;
  v_seat int;
  v_id uuid;
begin
  select * into v_prof from public.profiles where id = v_user;
  if v_prof.id is null or v_prof.deleted_at is not null then raise exception 'profile_required'; end if;
  if v_prof.is_on_hold or v_prof.is_banned then raise exception 'account_on_hold'; end if;
  if p_deadline_hours not in (1,3,6,24) then raise exception 'invalid_deadline'; end if;
  if p_starts_at < now() + make_interval(hours => p_deadline_hours) then raise exception 'starts_too_soon'; end if;
  if p_women_only and v_prof.gender <> 'female' then raise exception 'women_only_organizer'; end if;
  if not exists (select 1 from public.pitches where id = p_pitch_id and (status in ('approved', 'unverified') or created_by = v_user)) then
    raise exception 'pitch_not_available';
  end if;

  perform public.assert_organizer_slot(v_user, p_starts_at, p_starts_at + make_interval(mins => p_duration_minutes));

  -- seat price: ceil(pitch/capacity) rounded UP to the next 5 ₺ (500 kuruş)
  v_seat := (ceil(ceil(p_pitch_price_kurus::numeric / v_cap) / 500) * 500)::int;

  insert into public.matches(organizer_id, pitch_id, starts_at, ends_at, format, capacity, min_players,
      pitch_price_kurus, seat_price_kurus, service_fee_kurus, women_only, level, join_deadline)
  values (v_user, p_pitch_id, p_starts_at, p_starts_at + make_interval(mins => p_duration_minutes), p_format, v_cap,
      coalesce(p_min_players, v_cap - 2), p_pitch_price_kurus, v_seat, public.cfg_int('service_fee_kurus'),
      p_women_only, p_level, p_starts_at - make_interval(hours => p_deadline_hours))
  returning id into v_id;

  -- organizer's own seat: reserved, no service fee
  insert into public.participants(match_id, user_id, status, is_organizer) values (v_id, v_user, 'reserved', true);

  if v_prof.created_at > now() - interval '24 hours' then
    perform public.log_event(v_user, 'create_match_new_account', v_id);
  end if;
  perform public.log_event(v_user, 'create_match', v_id);
  return v_id;
end $$;
