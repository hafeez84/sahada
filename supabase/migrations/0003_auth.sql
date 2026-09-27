-- Sahada 0003_auth.sql — what Phase 2 (accounts and onboarding) adds on top of 0001.
-- Business rules: docs/SPEC.md §3 (onboarding, deletion) and §9.3 (limits).

-- ---------------------------------------------------------------- avatars bucket
-- Public read so "Mert K." photos render without signed URLs; write only inside a folder
-- named after the owner's uid, so nobody can overwrite anyone else's photo.
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

create policy avatars_read on storage.objects for select
  to authenticated, anon using (bucket_id = 'avatars');

create policy avatars_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

-- ---------------------------------------------------------------- OTP limits (SPEC §3, §9.3)
-- Supabase's own auth rate limits cover the per-IP caps. What they do not express is
-- "3 wrong codes for this phone → 10 minutes out", so that is tracked here.
create table public.otp_attempts (
  phone text primary key,
  failures int not null default 0,
  sends_today int not null default 0,
  send_day date not null default (now() at time zone 'Europe/Istanbul')::date,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.otp_attempts enable row level security;
-- No policies: reachable only through the security-definer functions below.

insert into public.app_config(key, value) values
  ('otp_max_failures', '3'),
  ('otp_lockout_minutes', '10'),
  ('otp_max_sends_per_day', '5')
on conflict (key) do nothing;

/** Seconds still to wait before this phone may try again; 0 when it is free to proceed. */
create or replace function public.otp_lockout_seconds(p_phone text, p_now timestamptz default now())
returns int language sql stable security definer set search_path = public as $$
  select greatest(0, coalesce(ceil(extract(epoch from (locked_until - p_now)))::int, 0))
  from public.otp_attempts where phone = p_phone
$$;

/** Called before requesting an SMS. Raises when locked out or over the daily send cap. */
create or replace function public.otp_can_send(p_phone text, p_now timestamptz default now())
returns void language plpgsql security definer set search_path = public as $$
declare v public.otp_attempts; v_today date := (p_now at time zone 'Europe/Istanbul')::date;
begin
  select * into v from public.otp_attempts where phone = p_phone for update;

  if v.phone is not null and v.locked_until is not null and v.locked_until > p_now then
    raise exception 'otp_locked_out' using hint = public.otp_lockout_seconds(p_phone, p_now)::text;
  end if;

  if v.phone is null then
    insert into public.otp_attempts(phone, sends_today, send_day) values (p_phone, 1, v_today);
    return;
  end if;

  -- The counter resets on the Istanbul calendar day, matching how the app shows times.
  if v.send_day <> v_today then
    update public.otp_attempts
       set sends_today = 1, send_day = v_today, updated_at = p_now where phone = p_phone;
    return;
  end if;

  if v.sends_today >= public.cfg_int('otp_max_sends_per_day') then
    raise exception 'otp_daily_cap';
  end if;

  update public.otp_attempts
     set sends_today = sends_today + 1, updated_at = p_now where phone = p_phone;
end $$;

/** Called after a rejected code. Locks the phone once the failure budget is spent. */
create or replace function public.otp_record_failure(p_phone text, p_now timestamptz default now())
returns int language plpgsql security definer set search_path = public as $$
declare v_failures int;
begin
  insert into public.otp_attempts(phone, failures) values (p_phone, 1)
  on conflict (phone) do update set failures = public.otp_attempts.failures + 1, updated_at = p_now
  returning failures into v_failures;

  if v_failures >= public.cfg_int('otp_max_failures') then
    update public.otp_attempts
       set locked_until = p_now + make_interval(mins => public.cfg_int('otp_lockout_minutes')),
           failures = 0, updated_at = p_now
     where phone = p_phone;
  end if;

  return public.otp_lockout_seconds(p_phone, p_now);
end $$;

/** Called after a successful sign-in, so a good code clears the slate. */
create or replace function public.otp_clear(p_phone text)
returns void language sql security definer set search_path = public as $$
  delete from public.otp_attempts where phone = p_phone
$$;

-- These run before there is a session, so anon needs them too.
grant execute on function public.otp_lockout_seconds(text, timestamptz) to anon, authenticated;
grant execute on function public.otp_can_send(text, timestamptz) to anon, authenticated;
grant execute on function public.otp_record_failure(text, timestamptz) to anon, authenticated;
grant execute on function public.otp_clear(text) to anon, authenticated;

-- ---------------------------------------------------------------- account deletion (SPEC §3)
-- App Store requires in-app deletion. Payments are kept for accounting, so the profile is
-- anonymised rather than removed: the auth user goes, the rows that reference it stay.
create or replace function public.delete_account()
returns void language plpgsql security definer set search_path = public, auth as $$
declare v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_authenticated';
  end if;

  update public.profiles
     set first_name = 'Silinmiş', last_name = 'Hesap',
         photo_path = null, position = null, level = null,
         gender = 'undisclosed', marketing_consent = false,
         deleted_at = now()
   where id = v_user;

  -- Stop future obligations: give up seats that have not been played yet.
  update public.participants p
     set status = 'cancelled_refund'
    from public.matches m
   where p.match_id = m.id
     and p.user_id = v_user
     and p.status in ('held', 'reserved')
     and m.starts_at > now();

  delete from public.devices where user_id = v_user;
  delete from public.otp_attempts
   where phone = (select phone from auth.users where id = v_user);

  perform public.log_event(v_user, 'account_deleted');

  -- The auth row is NOT deleted: profiles.id cascades from it, and matches/participants/
  -- payments reference the profile. Instead the login is retired — the identity goes and the
  -- phone is replaced with a tombstone, which frees the real number for a fresh sign-up
  -- ("one account per phone number", SPEC §3) while the anonymised history stays intact.
  delete from auth.identities where user_id = v_user;
  update auth.users
     set phone = 'deleted:' || v_user::text,
         phone_confirmed_at = null,
         email = null,
         banned_until = 'infinity'::timestamptz,
         updated_at = now()
   where id = v_user;
end $$;

revoke execute on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
