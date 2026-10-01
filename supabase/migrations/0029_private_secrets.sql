-- Edge Functions read server-side secrets from private.secrets (0001, also holds checkin_hmac)
-- when they aren't set as function env (CLAUDE.md: secrets live only in Edge Function env /
-- private tables). Only the service role may call this; values are written by hand, never in git.

create or replace function public.service_secret(p_name text)
returns text language sql stable security definer set search_path = private as $$
  select value from private.secrets where key = p_name
$$;
revoke execute on function public.service_secret(text) from public, anon, authenticated;
grant execute on function public.service_secret(text) to service_role;
