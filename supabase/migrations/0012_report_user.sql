-- "Bildir" on the report sheet (SPEC §7.6). Stores the report for review; blocking is a direct
-- insert on public.blocks (blocks_self policy). Review/risk scoring is Phase 7.
create or replace function public.report_user(p_reported uuid, p_reason report_reason_t, p_details text default null, p_match_id uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null or not exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'profile_required'; end if;
  if p_reported = auth.uid() then raise exception 'cannot_report_self'; end if;
  insert into public.reports(reporter_id, reported_id, match_id, reason, details)
  values (auth.uid(), p_reported, p_match_id, p_reason, nullif(trim(p_details), ''))
  returning id into v_id;
  perform public.log_event(auth.uid(), 'report_user', p_match_id);
  return v_id;
end $$;
revoke execute on function public.report_user(uuid, report_reason_t, text, uuid) from public, anon, authenticated;
grant execute on function public.report_user(uuid, report_reason_t, text, uuid) to authenticated;
