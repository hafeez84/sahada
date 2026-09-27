-- Sahada 0001_init.sql
-- Tables, RLS, and core RPCs for v1. Business rules: docs/SPEC.md.
-- Money = integer kuruş. Time = timestamptz (display Europe/Istanbul).
-- Lifecycle/check-in functions take p_now for testability (default now()).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- types
create type position_t as enum ('goalkeeper','defender','midfielder','forward');
create type level_t as enum ('beginner','intermediate','advanced');
create type gender_t as enum ('female','male','undisclosed');
create type trust_t as enum ('new','verified','trusted_organizer');
create type match_format_t as enum ('5v5','6v6','7v7','8v8');
create type match_status_t as enum ('open','booking','confirmed','played','disputed','cancelled');
create type participant_status_t as enum ('held','reserved','checked_in','no_show','cancelled_refund','cancelled_late','removed','expired');
create type payment_status_t as enum ('initiated','succeeded','failed','refund_requested','refunded','refund_failed');
create type report_reason_t as enum ('no_show','fake_match_fraud','asked_money_iban','abusive','other');

-- ---------------------------------------------------------------- config & secrets
create table public.app_config (
  key text primary key,
  value jsonb not null
);
insert into public.app_config(key, value) values
  ('service_fee_kurus', '1500'),
  ('hold_minutes', '10'),
  ('booking_window_minutes', '120'),
  ('free_cancel_hours', '24'),
  ('checkin_radius_m', '300'),
  ('checkin_open_minutes_before', '30'),
  ('checkin_close_minutes_after', '30'),
  ('rating_window_hours', '48'),
  ('max_held_seats', '3'),
  ('risk_hold_threshold', '60'),
  ('risk_ban_threshold', '100');

create schema if not exists private;
revoke all on schema private from public;
create table private.secrets (key text primary key, value text not null);
-- set in each environment:  insert into private.secrets values ('checkin_hmac', '<random 32+ bytes>');

create or replace function public.cfg_int(p_key text) returns int
language sql stable as $$ select (value #>> '{}')::int from public.app_config where key = p_key $$;

-- ---------------------------------------------------------------- profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text not null check (char_length(first_name) between 1 and 40),
  last_name text not null check (char_length(last_name) between 1 and 40),
  city text not null default 'Malatya',
  position position_t,
  level level_t,
  gender gender_t not null default 'undisclosed',
  photo_path text,
  trust trust_t not null default 'new',
  reliability numeric(4,3),            -- 0..1, null = "Yeni"
  matches_played int not null default 0,
  fair_play_avg numeric(3,2),
  is_on_hold boolean not null default false,
  is_banned boolean not null default false,
  kvkk_accepted_at timestamptz not null,
  terms_version text not null default 'v1',
  marketing_consent boolean not null default false,
  marketing_consent_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

-- Users may only change their own "profile" fields, never trust/ban/stats.
create or replace function public.profiles_guard() returns trigger
language plpgsql as $$
begin
  if current_user in ('authenticated','anon') then
    if new.trust is distinct from old.trust or new.is_on_hold is distinct from old.is_on_hold
       or new.is_banned is distinct from old.is_banned or new.reliability is distinct from old.reliability
       or new.matches_played is distinct from old.matches_played or new.fair_play_avg is distinct from old.fair_play_avg then
      raise exception 'not allowed';
    end if;
  end if;
  return new;
end $$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.profiles_guard();

-- Public projection: "Mert K." — no last name, no phone.
create view public.public_profiles as
  select id, first_name, left(last_name, 1) || '.' as last_initial, city, position, level,
         photo_path, trust, reliability, matches_played, fair_play_avg
  from public.profiles
  where not is_banned and deleted_at is null;

-- ---------------------------------------------------------------- pitches
create table public.pitches (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  city text not null default 'Malatya',
  district text,
  address text,
  lat double precision not null,
  lng double precision not null,
  phone text,
  indoor boolean not null default false,
  pitch_count int not null default 1,
  is_partner boolean not null default false,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- matches
create table public.matches (
  id uuid primary key default gen_random_uuid(),
  organizer_id uuid not null references public.profiles(id),
  pitch_id uuid not null references public.pitches(id),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  format match_format_t not null,
  capacity int not null check (capacity between 8 and 22),
  min_players int not null,
  pitch_price_kurus int not null check (pitch_price_kurus > 0),
  seat_price_kurus int not null,      -- ceil(pitch/capacity) rounded up to 5 ₺, computed in create_match
  service_fee_kurus int not null,
  women_only boolean not null default false,
  level level_t,
  join_deadline timestamptz not null,
  booking_deadline timestamptz,
  booked_under_name text,
  whatsapp_link text,
  status match_status_t not null default 'open',
  share_code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  crew_id uuid,
  repeat_of uuid references public.matches(id),
  priority_until timestamptz,          -- repeat matches: only previous players can join before this
  cancelled_reason text,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (join_deadline <= starts_at),
  check (min_players between 6 and capacity)
);
create index on public.matches (status, starts_at);
create index on public.matches (organizer_id);

-- ---------------------------------------------------------------- participants
create table public.participants (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  status participant_status_t not null default 'held',
  is_organizer boolean not null default false,
  hold_expires_at timestamptz,
  cash_collected boolean not null default false,
  checked_in_at timestamptz,
  checkin_method text check (checkin_method in ('qr','gps','organizer')),
  checkin_distance_m int,
  cancelled_at timestamptz,
  created_at timestamptz not null default now()
);
-- one active seat per user per match (re-joining after cancel is allowed)
create unique index participants_one_active on public.participants (match_id, user_id)
  where status in ('held','reserved','checked_in');
create index on public.participants (user_id, status);

-- ---------------------------------------------------------------- payments
create table public.payments (
  id uuid primary key default gen_random_uuid(),   -- also iyzico conversationId
  user_id uuid not null references public.profiles(id),
  match_id uuid not null references public.matches(id),
  participant_id uuid not null references public.participants(id),
  amount_kurus int not null check (amount_kurus > 0),
  currency text not null default 'TRY',
  status payment_status_t not null default 'initiated',
  provider text not null default 'iyzico',
  provider_token text,
  provider_payment_id text,
  card_fingerprint text,               -- e.g. bin+last4 hash from provider, for velocity rules
  provider_raw jsonb,
  refund_reason text,
  refund_attempts int not null default 0,
  refunded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.payments (status);
create index on public.payments (user_id, created_at);

-- ---------------------------------------------------------------- social
create table public.ratings (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  rater_id uuid not null references public.profiles(id),
  ratee_id uuid not null references public.profiles(id),
  fair_play smallint check (fair_play between 1 and 5),
  showed_up boolean not null default true,
  created_at timestamptz not null default now(),
  unique (match_id, rater_id, ratee_id),
  check (rater_id <> ratee_id)
);

create table public.crews (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  owner_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now()
);
create table public.crew_members (
  crew_id uuid not null references public.crews(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  added_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  primary key (crew_id, user_id)
);
alter table public.matches add constraint matches_crew_fk foreign key (crew_id) references public.crews(id);

-- ---------------------------------------------------------------- trust & safety
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id),
  reported_id uuid not null references public.profiles(id),
  match_id uuid references public.matches(id),
  reason report_reason_t not null,
  details text check (char_length(details) <= 1000),
  status text not null default 'open' check (status in ('open','reviewed','actioned','dismissed')),
  created_at timestamptz not null default now()
);
create table public.blocks (
  blocker_id uuid not null references public.profiles(id),
  blocked_id uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id)
);
create table public.devices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  device_hash text not null,
  platform text,
  push_token text,
  last_seen_at timestamptz not null default now(),
  unique (user_id, device_hash)
);
create table public.events (
  id bigserial primary key,
  user_id uuid,
  type text not null,
  match_id uuid,
  payload jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index on public.events (user_id, type, created_at);
create table public.risk_scores (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  score int not null default 0,
  reasons jsonb not null default '[]',
  updated_at timestamptz not null default now()
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  type text not null,
  title text not null,
  body text not null,
  data jsonb not null default '{}',
  sent_at timestamptz,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);

-- ---------------------------------------------------------------- RLS
alter table public.app_config enable row level security;
alter table public.profiles enable row level security;
alter table public.pitches enable row level security;
alter table public.matches enable row level security;
alter table public.participants enable row level security;
alter table public.payments enable row level security;
alter table public.ratings enable row level security;
alter table public.crews enable row level security;
alter table public.crew_members enable row level security;
alter table public.reports enable row level security;
alter table public.blocks enable row level security;
alter table public.devices enable row level security;
alter table public.events enable row level security;
alter table public.risk_scores enable row level security;
alter table public.notifications enable row level security;

create policy cfg_read on public.app_config for select to authenticated using (true);

create policy profiles_self_read on public.profiles for select to authenticated using (id = auth.uid());
create policy profiles_self_insert on public.profiles for insert to authenticated with check (id = auth.uid());
create policy profiles_self_update on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
grant select on public.public_profiles to authenticated;

create policy pitches_read on public.pitches for select to authenticated
  using (status = 'approved' or created_by = auth.uid());
create policy pitches_add on public.pitches for insert to authenticated
  with check (created_by = auth.uid() and status = 'pending' and is_partner = false);

-- matches & participants: read-only for clients; all writes through RPCs (security definer)
create policy matches_read on public.matches for select to authenticated using (true);
create policy participants_read on public.participants for select to authenticated using (true);

create policy payments_self_read on public.payments for select to authenticated using (user_id = auth.uid());

create policy ratings_self_read on public.ratings for select to authenticated using (rater_id = auth.uid());

create or replace function public.is_crew_member(p_crew uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.crew_members where crew_id = p_crew and user_id = auth.uid())
$$;
create policy crews_member_read on public.crews for select to authenticated using (public.is_crew_member(id));
create policy crew_members_read on public.crew_members for select to authenticated using (public.is_crew_member(crew_id));

create policy reports_self_read on public.reports for select to authenticated using (reporter_id = auth.uid());

create policy blocks_self on public.blocks for all to authenticated
  using (blocker_id = auth.uid()) with check (blocker_id = auth.uid());

create policy devices_self on public.devices for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy notifications_self_read on public.notifications for select to authenticated using (user_id = auth.uid());
create policy notifications_self_update on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
-- events, risk_scores: no client policies (server only)

-- ---------------------------------------------------------------- helpers
create or replace function public.haversine_m(lat1 float8, lng1 float8, lat2 float8, lng2 float8)
returns int language sql immutable as $$
  select round(2 * 6371000 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2))))::int
$$;

create or replace function public.log_event(p_user uuid, p_type text, p_match uuid default null, p_payload jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into public.events(user_id, type, match_id, payload) values (p_user, p_type, p_match, p_payload)
$$;

create or replace function public.seats_taken(p_match uuid) returns int
language sql stable as $$
  select count(*)::int from public.participants
  where match_id = p_match and status in ('held','reserved','checked_in')
$$;

create or replace function public.seats_confirmed(p_match uuid) returns int
language sql stable as $$
  select count(*)::int from public.participants
  where match_id = p_match and status in ('reserved','checked_in')
$$;

create or replace function public.notify(p_user uuid, p_type text, p_title text, p_body text, p_data jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into public.notifications(user_id, type, title, body, data) values (p_user, p_type, p_title, p_body, p_data)
$$;

create or replace function public.notify_match(p_match uuid, p_type text, p_title text, p_body text)
returns void language sql security definer set search_path = public as $$
  insert into public.notifications(user_id, type, title, body, data)
  select p.user_id, p_type, p_title, p_body, jsonb_build_object('match_id', p_match)
  from public.participants p where p.match_id = p_match and p.status in ('reserved','checked_in')
$$;

-- Mark all paid, active seats of a match for refund (used when a match is cancelled).
create or replace function public.request_refunds_for_match(p_match uuid, p_reason text)
returns void language sql security definer set search_path = public as $$
  update public.payments set status = 'refund_requested', refund_reason = p_reason, updated_at = now()
  where match_id = p_match and status = 'succeeded';
$$;

-- ---------------------------------------------------------------- create_match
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
  v_limit int;
  v_open int;
  v_seat int;
  v_id uuid;
begin
  select * into v_prof from public.profiles where id = v_user;
  if v_prof.id is null or v_prof.deleted_at is not null then raise exception 'profile_required'; end if;
  if v_prof.is_on_hold or v_prof.is_banned then raise exception 'account_on_hold'; end if;
  if p_deadline_hours not in (1,3,6,24) then raise exception 'invalid_deadline'; end if;
  if p_starts_at < now() + make_interval(hours => p_deadline_hours) then raise exception 'starts_too_soon'; end if;
  if p_women_only and v_prof.gender <> 'female' then raise exception 'women_only_organizer'; end if;
  if not exists (select 1 from public.pitches where id = p_pitch_id and (status = 'approved' or created_by = v_user)) then
    raise exception 'pitch_not_available';
  end if;

  v_limit := case v_prof.trust when 'new' then 1 when 'verified' then 3 else 10 end;
  select count(*) into v_open from public.matches
    where organizer_id = v_user and status in ('open','booking','confirmed');
  if v_open >= v_limit then raise exception 'organizer_limit_reached'; end if;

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

-- ---------------------------------------------------------------- reserve_seat
create or replace function public.reserve_seat(p_match_id uuid)
returns table (participant_id uuid, payment_id uuid)
language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_prof public.profiles;
  v_m public.matches;
  v_part uuid;
  v_pay uuid;
begin
  select * into v_prof from public.profiles where id = v_user;
  if v_prof.id is null or v_prof.deleted_at is not null then raise exception 'profile_required'; end if;
  if v_prof.is_on_hold or v_prof.is_banned then raise exception 'account_on_hold'; end if;

  -- lock the match row so concurrent reservations cannot oversell
  select * into v_m from public.matches where id = p_match_id for update;
  if v_m.id is null then raise exception 'match_not_found'; end if;
  if v_m.status not in ('open','booking','confirmed') then raise exception 'match_not_joinable'; end if;
  if now() > v_m.join_deadline then raise exception 'join_deadline_passed'; end if;
  if v_m.women_only and v_prof.gender <> 'female' then raise exception 'women_only'; end if;
  if v_m.priority_until is not null and now() < v_m.priority_until and not exists (
      select 1 from public.participants p where p.match_id = v_m.repeat_of and p.user_id = v_user
        and p.status in ('reserved','checked_in')) then
    raise exception 'priority_window';
  end if;
  if exists (select 1 from public.blocks b where (b.blocker_id = v_user and b.blocked_id = v_m.organizer_id)
                                              or (b.blocker_id = v_m.organizer_id and b.blocked_id = v_user)) then
    raise exception 'blocked';
  end if;
  if exists (select 1 from public.participants where match_id = p_match_id and user_id = v_user
             and status in ('held','reserved','checked_in')) then
    raise exception 'already_joined';
  end if;
  if (select count(*) from public.participants where user_id = v_user and status = 'held'
        and hold_expires_at > now()) >= public.cfg_int('max_held_seats') then
    raise exception 'too_many_holds';
  end if;
  if (select count(*) from public.payments where user_id = v_user and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'payment_rate_limited';
  end if;
  if public.seats_taken(p_match_id) >= v_m.capacity then raise exception 'match_full'; end if;

  insert into public.participants(match_id, user_id, status, hold_expires_at)
    values (p_match_id, v_user, 'held', now() + make_interval(mins => public.cfg_int('hold_minutes')))
    returning id into v_part;
  insert into public.payments(user_id, match_id, participant_id, amount_kurus)
    values (v_user, p_match_id, v_part, v_m.service_fee_kurus)
    returning id into v_pay;

  perform public.log_event(v_user, 'reserve', p_match_id, jsonb_build_object('payment_id', v_pay));
  participant_id := v_part; payment_id := v_pay;
  return next;
end $$;

-- Called ONLY by the payments-callback Edge Function (service role) after verifying with iyzico.
create or replace function public.mark_payment_succeeded(p_payment_id uuid, p_provider_payment_id text, p_card_fingerprint text, p_raw jsonb)
returns text   -- 'reserved' | 'already_processed' | 'refunded_full'
language plpgsql security definer set search_path = public as $$
declare
  v_pay public.payments;
  v_part public.participants;
  v_m public.matches;
begin
  select * into v_pay from public.payments where id = p_payment_id for update;
  if v_pay.id is null then raise exception 'payment_not_found'; end if;
  if v_pay.status <> 'initiated' and v_pay.status <> 'failed' then return 'already_processed'; end if;

  select * into v_m from public.matches where id = v_pay.match_id for update;
  select * into v_part from public.participants where id = v_pay.participant_id for update;

  update public.payments set status = 'succeeded', provider_payment_id = p_provider_payment_id,
    card_fingerprint = p_card_fingerprint, provider_raw = p_raw, updated_at = now() where id = p_payment_id;

  if v_part.status = 'held' then
    update public.participants set status = 'reserved', hold_expires_at = null where id = v_part.id;
  elsif v_part.status = 'expired' and v_m.status in ('open','booking','confirmed')
        and public.seats_taken(v_m.id) < v_m.capacity then
    update public.participants set status = 'reserved', hold_expires_at = null where id = v_part.id;
  else
    update public.payments set status = 'refund_requested', refund_reason = 'seat_unavailable_after_payment'
      where id = p_payment_id;
    return 'refunded_full';
  end if;

  perform public.log_event(v_pay.user_id, 'payment_success', v_m.id);
  perform public.run_lifecycle_for_match(v_m.id);
  return 'reserved';
end $$;

create or replace function public.mark_payment_failed(p_payment_id uuid, p_raw jsonb)
returns void language plpgsql security definer set search_path = public as $$
declare v_user uuid; v_match uuid;
begin
  update public.payments set status = 'failed', provider_raw = p_raw, updated_at = now()
    where id = p_payment_id and status = 'initiated'
    returning user_id, match_id into v_user, v_match;
  if v_user is not null then perform public.log_event(v_user, 'payment_fail', v_match); end if;
end $$;

-- ---------------------------------------------------------------- cancellation
create or replace function public.preview_cancel(p_participant_id uuid)
returns table (refundable boolean, amount_kurus int, hours_left numeric)
language sql stable security definer set search_path = public as $$
  select (m.starts_at - now()) >= make_interval(hours => public.cfg_int('free_cancel_hours')),
         coalesce((select pay.amount_kurus from public.payments pay where pay.participant_id = p.id and pay.status = 'succeeded' limit 1), 0),
         round(extract(epoch from (m.starts_at - now())) / 3600, 1)
  from public.participants p join public.matches m on m.id = p.match_id
  where p.id = p_participant_id and p.user_id = auth.uid()
$$;

create or replace function public.cancel_seat(p_participant_id uuid)
returns text  -- 'refund' | 'late_no_refund'
language plpgsql security definer set search_path = public as $$
declare
  v_p public.participants;
  v_m public.matches;
  v_refund boolean;
begin
  select * into v_p from public.participants where id = p_participant_id and user_id = auth.uid() for update;
  if v_p.id is null then raise exception 'not_found'; end if;
  if v_p.is_organizer then raise exception 'organizer_must_cancel_match'; end if;
  if v_p.status not in ('held','reserved') then raise exception 'not_cancellable'; end if;
  select * into v_m from public.matches where id = v_p.match_id;
  if now() >= v_m.starts_at then raise exception 'match_started'; end if;

  v_refund := (v_m.starts_at - now()) >= make_interval(hours => public.cfg_int('free_cancel_hours'));
  update public.participants
    set status = case when v_refund or v_p.status = 'held' then 'cancelled_refund'::participant_status_t
                      else 'cancelled_late'::participant_status_t end,
        cancelled_at = now()
    where id = v_p.id;
  if v_refund then
    update public.payments set status = 'refund_requested', refund_reason = 'player_cancel', updated_at = now()
      where participant_id = v_p.id and status = 'succeeded';
  end if;
  perform public.log_event(auth.uid(), case when v_refund then 'cancel' else 'late_cancel' end, v_m.id);
  return case when v_refund then 'refund' else 'late_no_refund' end;
end $$;

-- ---------------------------------------------------------------- organizer actions
create or replace function public.confirm_booking(p_match_id uuid, p_booked_name text)
returns void language plpgsql security definer set search_path = public as $$
declare v_m public.matches;
begin
  select * into v_m from public.matches where id = p_match_id and organizer_id = auth.uid() for update;
  if v_m.id is null then raise exception 'not_organizer'; end if;
  if v_m.status <> 'booking' then raise exception 'not_in_booking'; end if;
  if now() > v_m.booking_deadline then raise exception 'booking_deadline_passed'; end if;
  update public.matches set status = 'confirmed', booked_under_name = nullif(trim(p_booked_name), '') where id = p_match_id;
  perform public.notify_match(p_match_id, 'match_confirmed', 'Maç onaylandı', 'Rezervasyon yapıldı. Görüşmek üzere!');
  perform public.log_event(auth.uid(), 'booking_confirmed', p_match_id);
end $$;

create or replace function public.organizer_cancel_match(p_match_id uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v_m public.matches;
begin
  select * into v_m from public.matches where id = p_match_id and organizer_id = auth.uid() for update;
  if v_m.id is null then raise exception 'not_organizer'; end if;
  if v_m.status not in ('open','booking','confirmed') then raise exception 'not_cancellable'; end if;
  update public.matches set status = 'cancelled', cancelled_reason = coalesce(p_reason, 'organizer_cancel') where id = p_match_id;
  perform public.notify_match(p_match_id, 'match_cancelled', 'Maç iptal edildi', 'Organizatör maçı iptal etti. Hizmet bedelin iade edilecek.');
  perform public.request_refunds_for_match(p_match_id, 'organizer_cancel');
  update public.participants set status = 'cancelled_refund', cancelled_at = now()
    where match_id = p_match_id and status in ('held','reserved');
  perform public.log_event(auth.uid(), case when v_m.status = 'confirmed' then 'organizer_cancel_confirmed' else 'organizer_cancel' end, p_match_id);
end $$;

create or replace function public.set_cash_collected(p_participant_id uuid, p_value boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.participants p set cash_collected = p_value
  from public.matches m
  where p.id = p_participant_id and m.id = p.match_id and m.organizer_id = auth.uid();
  if not found then raise exception 'not_organizer'; end if;
end $$;

-- ---------------------------------------------------------------- check-in
create or replace function public.checkin_code_for(p_match uuid, p_bucket bigint)
-- `extensions` is on the path because Supabase installs pgcrypto (hmac) there, not in public.
returns text language sql stable security definer set search_path = public, private, extensions as $$
  select substr(encode(hmac(p_match::text || ':' || p_bucket::text,
                            (select value from private.secrets where key = 'checkin_hmac'), 'sha256'), 'hex'), 1, 8)
$$;
revoke execute on function public.checkin_code_for(uuid, bigint) from public, anon, authenticated;

create or replace function public.get_checkin_code(p_match_id uuid)
returns table (code text, expires_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare v_bucket bigint := floor(extract(epoch from now()) / 60);
begin
  if not exists (select 1 from public.matches where id = p_match_id and organizer_id = auth.uid()) then
    raise exception 'not_organizer';
  end if;
  code := public.checkin_code_for(p_match_id, v_bucket);
  expires_at := to_timestamp((v_bucket + 1) * 60);
  return next;
end $$;

-- Internal (testable) version: explicit user + clock. Not callable by clients.
create or replace function public.check_in_at(p_user uuid, p_match_id uuid, p_code text,
  p_lat float8, p_lng float8, p_now timestamptz)
returns text  -- 'ok'
language plpgsql security definer set search_path = public as $$
declare
  v_m public.matches;
  v_pitch public.pitches;
  v_bucket bigint := floor(extract(epoch from p_now) / 60);
  v_dist int;
  v_method text;
begin
  select * into v_m from public.matches where id = p_match_id;
  if v_m.id is null or v_m.status <> 'confirmed' then raise exception 'not_confirmed'; end if;
  if p_now < v_m.starts_at - make_interval(mins => public.cfg_int('checkin_open_minutes_before'))
     or p_now > v_m.starts_at + make_interval(mins => public.cfg_int('checkin_close_minutes_after')) then
    raise exception 'checkin_closed';
  end if;
  select * into v_pitch from public.pitches where id = v_m.pitch_id;

  if p_code is not null and (p_code = public.checkin_code_for(p_match_id, v_bucket)
                             or p_code = public.checkin_code_for(p_match_id, v_bucket - 1)) then
    v_method := 'qr';
  elsif p_lat is not null and p_lng is not null then
    v_dist := public.haversine_m(p_lat, p_lng, v_pitch.lat, v_pitch.lng);
    if v_dist > public.cfg_int('checkin_radius_m') then
      perform public.log_event(p_user, 'checkin_reject', p_match_id, jsonb_build_object('distance_m', v_dist));
      raise exception 'too_far';
    end if;
    v_method := 'gps';
  else
    perform public.log_event(p_user, 'checkin_reject', p_match_id, jsonb_build_object('reason', 'bad_code'));
    raise exception 'invalid_code';
  end if;

  update public.participants set status = 'checked_in', checked_in_at = p_now,
         checkin_method = v_method, checkin_distance_m = v_dist
  where match_id = p_match_id and user_id = p_user and status = 'reserved';
  if not found then raise exception 'no_reserved_seat'; end if;
  perform public.log_event(p_user, 'checkin_ok', p_match_id, jsonb_build_object('method', v_method));
  return 'ok';
end $$;

create or replace function public.check_in(p_match_id uuid, p_code text default null,
  p_lat float8 default null, p_lng float8 default null)
returns text language sql security definer set search_path = public as $$
  select public.check_in_at(auth.uid(), p_match_id, p_code, p_lat, p_lng, now())
$$;

-- ---------------------------------------------------------------- lifecycle (SPEC §5.3)
create or replace function public.run_lifecycle_for_match(p_match_id uuid, p_now timestamptz default now())
returns match_status_t
language plpgsql security definer set search_path = public as $$
declare
  v_m public.matches;
  v_partner boolean;
  v_conf int;
  v_checked int;
begin
  select * into v_m from public.matches where id = p_match_id for update;
  if v_m.id is null then return null; end if;

  -- expire stale holds
  update public.participants set status = 'expired'
    where match_id = p_match_id and status = 'held' and hold_expires_at < p_now;

  select is_partner into v_partner from public.pitches where id = v_m.pitch_id;
  v_conf := public.seats_confirmed(p_match_id);

  if v_m.status = 'open' then
    if v_conf >= v_m.min_players then
      if v_partner then
        update public.matches set status = 'confirmed' where id = p_match_id;
        perform public.notify_match(p_match_id, 'match_confirmed', 'Maç onaylandı', 'Yeterli oyuncu toplandı.');
        return 'confirmed';
      else
        update public.matches set status = 'booking',
          booking_deadline = least(p_now + make_interval(mins => public.cfg_int('booking_window_minutes')),
                                   v_m.starts_at - interval '60 minutes')
          where id = p_match_id;
        perform public.notify(v_m.organizer_id, 'booking_window', 'Rezervasyon zamanı',
          'Yeterli oyuncu toplandı. Sahayı arayıp rezervasyonu onayla.', jsonb_build_object('match_id', p_match_id));
        return 'booking';
      end if;
    elsif p_now > v_m.join_deadline then
      update public.matches set status = 'cancelled', cancelled_reason = 'not_filled' where id = p_match_id;
      perform public.notify_match(p_match_id, 'match_cancelled', 'Maç dolmadı', 'Maç yeterli oyuncuya ulaşmadı. Hizmet bedelin iade edilecek.');
      perform public.request_refunds_for_match(p_match_id, 'not_filled');
      update public.participants set status = 'cancelled_refund', cancelled_at = p_now
        where match_id = p_match_id and status in ('held','reserved');
      return 'cancelled';
    end if;

  elsif v_m.status = 'booking' then
    if p_now > v_m.booking_deadline then
      update public.matches set status = 'cancelled', cancelled_reason = 'booking_timeout' where id = p_match_id;
      perform public.notify_match(p_match_id, 'match_cancelled', 'Maç iptal edildi', 'Saha rezervasyonu yapılmadı. Hizmet bedelin iade edilecek.');
      perform public.request_refunds_for_match(p_match_id, 'booking_timeout');
      update public.participants set status = 'cancelled_refund', cancelled_at = p_now
        where match_id = p_match_id and status in ('held','reserved');
      perform public.log_event(v_m.organizer_id, 'booking_timeout', p_match_id);
      return 'cancelled';
    end if;

  elsif v_m.status = 'confirmed' and p_now > v_m.ends_at then
    select count(*) into v_checked from public.participants where match_id = p_match_id and status = 'checked_in';
    if v_checked >= ceil(v_m.min_players / 2.0) then
      update public.participants set status = 'no_show' where match_id = p_match_id and status = 'reserved';
      update public.matches set status = 'played' where id = p_match_id;
      perform public.notify_match(p_match_id, 'rate_prompt', 'Maç nasıldı?', 'Takım arkadaşlarını puanla.');
      return 'played';
    else
      update public.matches set status = 'disputed' where id = p_match_id;
      return 'disputed';
    end if;
  end if;

  return v_m.status;
end $$;

-- Scheduled every 5 minutes by pg_cron (see 0002_cron.sql).
create or replace function public.run_lifecycle(p_now timestamptz default now())
returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select id from public.matches where status in ('open','booking','confirmed') loop
    perform public.run_lifecycle_for_match(r.id, p_now);
    n := n + 1;
  end loop;
  return n;
end $$;

-- ---------------------------------------------------------------- admin view (Supabase Studio only)
create view public.admin_review_queue as
  select 'user_on_hold' as kind, p.id::text as ref, p.first_name || ' ' || p.last_name as label, rs.score::text as detail, rs.updated_at as at
    from public.profiles p left join public.risk_scores rs on rs.user_id = p.id where p.is_on_hold or p.is_banned
  union all
  select 'open_report', r.id::text, r.reason::text, coalesce(r.details, ''), r.created_at from public.reports r where r.status = 'open'
  union all
  select 'disputed_match', m.id::text, m.share_code, m.starts_at::text, m.created_at from public.matches m where m.status = 'disputed'
  union all
  select 'refund_failed', pay.id::text, pay.amount_kurus::text, coalesce(pay.refund_reason, ''), pay.updated_at from public.payments pay where pay.status = 'refund_failed';
revoke all on public.admin_review_queue from anon, authenticated;

-- ---------------------------------------------------------------- grants
revoke execute on function public.mark_payment_succeeded(uuid, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.mark_payment_failed(uuid, jsonb) from public, anon, authenticated;
revoke execute on function public.run_lifecycle(timestamptz) from public, anon, authenticated;
revoke execute on function public.run_lifecycle_for_match(uuid, timestamptz) from public, anon, authenticated;
revoke execute on function public.request_refunds_for_match(uuid, text) from public, anon, authenticated;
revoke execute on function public.notify(uuid, text, text, text, jsonb) from public, anon, authenticated;
revoke execute on function public.notify_match(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function public.log_event(uuid, text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.create_match(uuid, timestamptz, match_format_t, int, int, int, int, boolean, level_t) to authenticated;
grant execute on function public.reserve_seat(uuid) to authenticated;
grant execute on function public.preview_cancel(uuid) to authenticated;
grant execute on function public.cancel_seat(uuid) to authenticated;
grant execute on function public.confirm_booking(uuid, text) to authenticated;
grant execute on function public.organizer_cancel_match(uuid, text) to authenticated;
grant execute on function public.set_cash_collected(uuid, boolean) to authenticated;
grant execute on function public.get_checkin_code(uuid) to authenticated;
revoke execute on function public.check_in_at(uuid, uuid, text, float8, float8, timestamptz) from public, anon, authenticated;
grant execute on function public.check_in(uuid, text, float8, float8) to authenticated;
-- TODO in later phases (see BUILD_PLAN): list_matches, submit_ratings, repeat_match, crews RPCs,
-- report_user, compute_risk, recompute_trust, delete_account.
