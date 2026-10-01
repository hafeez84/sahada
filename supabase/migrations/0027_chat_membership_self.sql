-- in_match_chat(match, user) was callable over /rpc, so anyone could ask whether another person
-- is in a match. The membership check now only answers for the caller (auth.uid()).

drop policy match_messages_read on public.match_messages;
drop function public.in_match_chat(uuid, uuid);

create or replace function public.in_match_chat(p_match uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.matches where id = p_match and organizer_id = auth.uid())
      or exists (select 1 from public.participants where match_id = p_match and user_id = auth.uid()
                 and status in ('held', 'reserved', 'checked_in'))
$$;
revoke execute on function public.in_match_chat(uuid) from public, anon;
grant execute on function public.in_match_chat(uuid) to authenticated;

create policy match_messages_read on public.match_messages for select to authenticated
  using (public.in_match_chat(match_id)
         and not exists (select 1 from public.blocks b where b.blocker_id = auth.uid() and b.blocked_id = match_messages.user_id));

create or replace function public.send_match_message(p_match_id uuid, p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_body text := trim(coalesce(p_body, ''));
  v_id uuid;
begin
  if not public.in_match_chat(p_match_id) then raise exception 'not_in_match'; end if;
  if (select status from public.matches where id = p_match_id) = 'cancelled' then raise exception 'match_cancelled'; end if;
  if char_length(v_body) not between 1 and 1000 then raise exception 'invalid_message'; end if;
  if (select count(*) from public.match_messages where user_id = v_user and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'rate_limited';
  end if;
  insert into public.match_messages (match_id, user_id, body) values (p_match_id, v_user, v_body) returning id into v_id;
  return v_id;
end $$;
