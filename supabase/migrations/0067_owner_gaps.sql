-- 10m follow-ups: an admin deletes a draft, reviewers see what a claim prepared, and owner reminders
-- follow the "Hatırlatmalar" switch.

-- A pending admin's own draft (owner-match → "Maçı sil"). Its hour is freed by matches_slots_follow.
create or replace function public.delete_draft(p_match_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.matches set status = 'cancelled'
   where id = p_match_id and organizer_id = auth.uid() and status = 'draft';
  if not found then raise exception 'not_draft'; end if;
end $$;
revoke execute on function public.delete_draft(uuid) from public, anon, authenticated;
grant execute on function public.delete_draft(uuid) to authenticated;

-- What approving a claim publishes, for the app admin (Yönetim) and the pitch's Sahip (Tesis).
create or replace function public.claim_prepared(p_pitch_id uuid, p_user_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not (public.is_admin() or public.is_pitch_sahip(p_pitch_id)) then raise exception 'not_allowed'; end if;
  return jsonb_build_object(
    'hours', (select count(*) from public.pitch_slots
               where pitch_id = p_pitch_id and created_by = p_user_id and pending and starts_at > now()),
    'matches', (select count(*) from public.matches
                 where pitch_id = p_pitch_id and organizer_id = p_user_id and status = 'draft'),
    'fields', (select coalesce(to_jsonb(field_labels), '[]') from public.pitch_owners
                where pitch_id = p_pitch_id and user_id = p_user_id),
    'isPlayer', (select is_player from public.profiles where id = p_user_id));
end $$;
revoke execute on function public.claim_prepared(uuid, uuid) from public, anon, authenticated;
grant execute on function public.claim_prepared(uuid, uuid) to authenticated;

-- push_notifications (0048) + the owner's daily and Monday reminders follow push_reminders.
create or replace function public.push_notifications()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_headers jsonb := jsonb_build_object('Content-Type', 'application/json', 'Accept', 'application/json');
  v_token text := public.service_secret('EXPO_ACCESS_TOKEN');
  v_batch jsonb;
begin
  if v_token is not null then v_headers := v_headers || jsonb_build_object('Authorization', 'Bearer ' || v_token); end if;
  for v_batch in
    select jsonb_agg(m.msg) from (
      select jsonb_build_object('to', d.push_token, 'title', n.title, 'body', n.body, 'sound', 'default',
               'data', jsonb_build_object('type', n.type, 'matchId', coalesce(n.data ->> 'match_id', n.data ->> 'tournament_id'), 'id', n.id)) as msg,
             (row_number() over () - 1) / 100 as chunk
      from new_rows n
      join public.profiles pr on pr.id = n.user_id and pr.deleted_at is null
      join public.devices d on d.user_id = n.user_id and d.push_token is not null
      where (n.type not in ('match_soon', 'checkin_open', 'owner_today', 'owner_post_hours') or pr.push_reminders)
        and (n.type not in ('fav_match', 'seat_left', 'weekly_digest') or pr.push_nearby)) m
    group by m.chunk
  loop
    perform net.http_post(url := 'https://exp.host/--/api/v2/push/send', body := v_batch, headers := v_headers);
  end loop;
  update public.notifications set sent_at = now() where id in (select id from new_rows);
  return null;
end $$;

-- owner_import_start (0064) without the Partner check, like post_slots in 0066: anyone preparing the
-- pitch (verified or pending) may import a schedule; the claim's field names apply while pending.
create or replace function public.owner_import_start(p_pitch_id uuid, p_limit int default 20)
returns text[] language plpgsql security definer set search_path = public as $$
begin
  if not public.prepares_pitch(p_pitch_id) then raise exception 'not_owner'; end if;
  if (select count(*) from public.events where user_id = auth.uid() and type = 'ai_import' and created_at > now() - interval '1 day')
     >= least(greatest(p_limit, 1), 20) then
    raise exception 'import_limit';
  end if;
  perform public.log_event(auth.uid(), 'ai_import', null, jsonb_build_object('pitch_id', p_pitch_id));
  return public.owner_field_labels(p_pitch_id, auth.uid());
end $$;
