-- Sahada 0005_rpc_grants.sql
-- Security fix: Supabase's default setup runs `alter default privileges ... grant execute on
-- functions to anon, authenticated` for the public schema, so every new function is reachable by
-- the fully unauthenticated `anon` role unless explicitly revoked. 0001_init.sql's grants section
-- did this for some RPCs (mark_payment_succeeded, run_lifecycle, ...) but not for create_match/
-- reserve_seat/preview_cancel/cancel_seat/confirm_booking/organizer_cancel_match/
-- set_cash_collected/get_checkin_code/check_in/is_crew_member — those were callable by anon via
-- PostgREST the whole time. Caught by `get_advisors(type: security)` (0028/0029) after
-- 0004_matches.sql added two more of the same shape (list_matches, get_match, get_match_by_code)
-- — get_match/get_match_by_code have no internal auth.uid() guard at all, so anon could read
-- match + participant names outright. (A first pass at this migration revoked only from `public`,
-- which left anon's own direct grant untouched — confirmed via
-- `has_function_privilege('anon', ..., 'execute')` still returning true. Revoking from `anon`
-- explicitly, as 0001/0003 already do correctly elsewhere, is what actually closes it.)
--
-- The write RPCs mostly failed safe already (auth.uid() is null for anon, so their internal
-- "does a profile/participant/match exist for this caller" checks raised an error) — this closes
-- the gap rather than relying on that as the boundary.

revoke execute on function public.create_match(uuid, timestamptz, match_format_t, int, int, int, int, boolean, level_t) from public, anon, authenticated;
revoke execute on function public.reserve_seat(uuid) from public, anon, authenticated;
revoke execute on function public.preview_cancel(uuid) from public, anon, authenticated;
revoke execute on function public.cancel_seat(uuid) from public, anon, authenticated;
revoke execute on function public.confirm_booking(uuid, text) from public, anon, authenticated;
revoke execute on function public.organizer_cancel_match(uuid, text) from public, anon, authenticated;
revoke execute on function public.set_cash_collected(uuid, boolean) from public, anon, authenticated;
revoke execute on function public.get_checkin_code(uuid) from public, anon, authenticated;
revoke execute on function public.check_in(uuid, text, float8, float8) from public, anon, authenticated;
revoke execute on function public.is_crew_member(uuid) from public, anon, authenticated;
revoke execute on function public.list_matches(float8, float8, timestamptz, timestamptz, match_format_t, numeric, level_t, boolean, boolean, boolean) from public, anon, authenticated;
revoke execute on function public.get_match(uuid, float8, float8) from public, anon, authenticated;
revoke execute on function public.get_match_by_code(text, float8, float8) from public, anon, authenticated;

grant execute on function public.create_match(uuid, timestamptz, match_format_t, int, int, int, int, boolean, level_t) to authenticated;
grant execute on function public.reserve_seat(uuid) to authenticated;
grant execute on function public.preview_cancel(uuid) to authenticated;
grant execute on function public.cancel_seat(uuid) to authenticated;
grant execute on function public.confirm_booking(uuid, text) to authenticated;
grant execute on function public.organizer_cancel_match(uuid, text) to authenticated;
grant execute on function public.set_cash_collected(uuid, boolean) to authenticated;
grant execute on function public.get_checkin_code(uuid) to authenticated;
grant execute on function public.check_in(uuid, text, float8, float8) to authenticated;
grant execute on function public.is_crew_member(uuid) to authenticated;
grant execute on function public.list_matches(float8, float8, timestamptz, timestamptz, match_format_t, numeric, level_t, boolean, boolean, boolean) to authenticated;
grant execute on function public.get_match(uuid, float8, float8) to authenticated;
grant execute on function public.get_match_by_code(text, float8, float8) to authenticated;
