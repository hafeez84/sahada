-- 1. The organizer sees the phone numbers of the players in their match, to call them (product
--    decision 2026-10-02; SPEC §3 "never shown" now has this one exception, KVKK text must say so).
-- 2. Photos in the match chat: a private bucket only chat members can read/write; the app
--    shrinks them before upload.

-- ---------------------------------------------------------------- roster phones
-- {user_id: "+90…"} for the active seats (held/reserved/checked-in) of my own match.
create or replace function public.match_phones(p_match_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not exists (select 1 from public.matches where id = p_match_id and organizer_id = auth.uid()) then
    raise exception 'not_organizer';
  end if;
  return coalesce((
    select jsonb_object_agg(p.user_id, '+' || ltrim(u.phone, '+'))
    from public.participants p
    join auth.users u on u.id = p.user_id
    join public.profiles pr on pr.id = p.user_id and pr.deleted_at is null
    where p.match_id = p_match_id and p.user_id <> auth.uid()
      and p.status in ('held', 'reserved', 'checked_in') and u.phone ~ '^\+?[0-9]+$'), '{}');
end $$;
revoke execute on function public.match_phones(uuid) from public, anon, authenticated;
grant execute on function public.match_phones(uuid) to authenticated;

-- ---------------------------------------------------------------- chat photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat', 'chat', false, 2097152, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

-- Path: <match id>/<my user id>/<file>. Members of that match's chat read; I write my own folder.
create policy chat_photos_read on storage.objects for select to authenticated
  using (bucket_id = 'chat' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
         and public.in_match_chat(((storage.foldername(name))[1])::uuid));
create policy chat_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'chat' and (storage.foldername(name))[1] ~ '^[0-9a-f-]{36}$'
              and (storage.foldername(name))[2] = auth.uid()::text
              and public.in_match_chat(((storage.foldername(name))[1])::uuid));

alter table public.match_messages add column image_path text;
alter table public.match_messages drop constraint match_messages_body_check;
alter table public.match_messages add constraint match_messages_body_check
  check (char_length(body) <= 1000 and (char_length(body) >= 1 or image_path is not null));

-- send_match_message (0030) + an optional photo I uploaded to this match's chat folder.
drop function public.send_match_message(uuid, text);
create or replace function public.send_match_message(p_match_id uuid, p_body text, p_image_path text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_body text := trim(coalesce(p_body, ''));
  v_id uuid;
begin
  if exists (select 1 from public.profiles where id = v_user and is_banned) then raise exception 'account_on_hold'; end if;
  if not public.in_match_chat(p_match_id) then raise exception 'not_in_match'; end if;
  if (select status from public.matches where id = p_match_id) = 'cancelled' then raise exception 'match_cancelled'; end if;
  if char_length(v_body) > 1000 or (v_body = '' and p_image_path is null) then raise exception 'invalid_message'; end if;
  if p_image_path is not null and (
       p_image_path not like p_match_id::text || '/' || v_user::text || '/%'
       or not exists (select 1 from storage.objects where bucket_id = 'chat' and name = p_image_path)) then
    raise exception 'invalid_image';
  end if;
  if (select count(*) from public.match_messages where user_id = v_user and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'rate_limited';
  end if;
  insert into public.match_messages (match_id, user_id, body, image_path)
    values (p_match_id, v_user, v_body, p_image_path) returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.send_match_message(uuid, text, text) from public, anon, authenticated;
grant execute on function public.send_match_message(uuid, text, text) to authenticated;
