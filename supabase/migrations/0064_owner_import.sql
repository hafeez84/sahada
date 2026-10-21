-- 10l (2026-10-21): the owner-import edge function asks here before calling the AI model. The caller
-- must manage the (partner) pitch; at most p_limit imports a day per person. Returns the field names.
create or replace function public.owner_import_start(p_pitch_id uuid, p_limit int default 20)
returns text[] language plpgsql security definer set search_path = public as $$
begin
  if not public.manages_pitch(p_pitch_id) then raise exception 'not_owner'; end if;
  if not exists (select 1 from public.pitches where id = p_pitch_id and is_partner) then raise exception 'not_partner'; end if;
  if (select count(*) from public.events where user_id = auth.uid() and type = 'ai_import' and created_at > now() - interval '1 day')
     >= least(greatest(p_limit, 1), 20) then
    raise exception 'import_limit';
  end if;
  perform public.log_event(auth.uid(), 'ai_import', null, jsonb_build_object('pitch_id', p_pitch_id));
  return public.pitch_field_labels(p_pitch_id);
end $$;
revoke execute on function public.owner_import_start(uuid, int) from public, anon, authenticated;
grant execute on function public.owner_import_start(uuid, int) to authenticated;
