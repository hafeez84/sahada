-- Account deletion must leave no usable session behind (see comment in the function).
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
         updated_at = now()
   where id = v_user;
  -- Revoke every session (refresh tokens cascade). Not banning: GoTrue answers /logout for a
  -- banned user with 500, and supabase-js then keeps the stored session on the device.
  delete from auth.sessions where user_id = v_user;
end $$;
