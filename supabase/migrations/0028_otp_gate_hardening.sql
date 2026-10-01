-- Sign-in OTP gate (0003) hardening, from the security advisor:
-- * otp_can_send / otp_record_failure took the time from the caller, so passing a future p_now
--   skipped a lockout and reset the daily send cap. They now always use the server clock.
-- * otp_clear was callable without a session, so anyone could wipe any number's lockout. It now
--   needs the session that the good code just created, and clears only that user's own number.
-- * otp_lockout_seconds is internal. Phones must look like auth.users.phone ("905…").
-- The client calls keep their shape: rpc('otp_can_send' | 'otp_record_failure' | 'otp_clear', { p_phone }).

drop function public.otp_can_send(text, timestamptz);
drop function public.otp_record_failure(text, timestamptz);
drop function public.otp_lockout_seconds(text, timestamptz);
drop function public.otp_clear(text);

create function public.otp_lockout_seconds(p_phone text)
returns int language sql stable security definer set search_path = public as $$
  select greatest(0, coalesce(ceil(extract(epoch from (locked_until - now())))::int, 0))
  from public.otp_attempts where phone = p_phone
$$;
revoke execute on function public.otp_lockout_seconds(text) from public, anon, authenticated;

/** Called before requesting an SMS. Raises when locked out or over the daily send cap. */
create function public.otp_can_send(p_phone text)
returns void language plpgsql security definer set search_path = public as $$
declare v public.otp_attempts; v_today date := (now() at time zone 'Europe/Istanbul')::date;
begin
  if p_phone !~ '^90[0-9]{10}$' then raise exception 'invalid_phone'; end if;
  select * into v from public.otp_attempts where phone = p_phone for update;

  if v.phone is not null and v.locked_until is not null and v.locked_until > now() then
    raise exception 'otp_locked_out' using hint = public.otp_lockout_seconds(p_phone)::text;
  end if;

  if v.phone is null then
    insert into public.otp_attempts(phone, sends_today, send_day) values (p_phone, 1, v_today);
    return;
  end if;

  -- The counter resets on the Istanbul calendar day, matching how the app shows times.
  if v.send_day <> v_today then
    update public.otp_attempts set sends_today = 1, send_day = v_today, updated_at = now() where phone = p_phone;
    return;
  end if;

  if v.sends_today >= public.cfg_int('otp_max_sends_per_day') then
    raise exception 'otp_daily_cap';
  end if;

  update public.otp_attempts set sends_today = sends_today + 1, updated_at = now() where phone = p_phone;
end $$;

/** Called after a rejected code. Locks the phone once the failure budget is spent. */
create function public.otp_record_failure(p_phone text)
returns int language plpgsql security definer set search_path = public as $$
declare v_failures int;
begin
  if p_phone !~ '^90[0-9]{10}$' then raise exception 'invalid_phone'; end if;
  insert into public.otp_attempts(phone, failures) values (p_phone, 1)
  on conflict (phone) do update set failures = public.otp_attempts.failures + 1, updated_at = now()
  returning failures into v_failures;

  if v_failures >= public.cfg_int('otp_max_failures') then
    update public.otp_attempts
       set locked_until = now() + make_interval(mins => public.cfg_int('otp_lockout_minutes')), failures = 0, updated_at = now()
     where phone = p_phone;
  end if;

  return public.otp_lockout_seconds(p_phone);
end $$;

-- These two run before there is a session.
revoke execute on function public.otp_can_send(text) from public;
grant execute on function public.otp_can_send(text) to anon, authenticated;
revoke execute on function public.otp_record_failure(text) from public;
grant execute on function public.otp_record_failure(text) to anon, authenticated;

/** Called right after a successful sign-in: clears the signed-in user's own number only. */
create function public.otp_clear(p_phone text)
returns void language sql security definer set search_path = public as $$
  delete from public.otp_attempts
  where phone = p_phone and phone = (select u.phone from auth.users u where u.id = auth.uid())
$$;
revoke execute on function public.otp_clear(text) from public, anon, authenticated;
grant execute on function public.otp_clear(text) to authenticated;
