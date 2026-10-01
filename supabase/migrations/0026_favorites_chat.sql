-- Favoriler tab (replaces Ekipler): favorite pitches and crews, a supported club, and a
-- one-per-hour notification when a match opens at a favorite (SPEC §7.6). Match chat (SPEC §7.7).

-- ---------------------------------------------------------------- favorites
alter table public.profiles add column fav_club text check (char_length(fav_club) <= 40);

create table public.favorite_pitches (
  user_id uuid not null references public.profiles(id) on delete cascade,
  pitch_id uuid not null references public.pitches(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, pitch_id)
);
create index on public.favorite_pitches (pitch_id);
alter table public.favorite_pitches enable row level security;
create policy favorite_pitches_own on public.favorite_pitches for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create table public.favorite_crews (
  user_id uuid not null references public.profiles(id) on delete cascade,
  crew_id uuid not null references public.crews(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, crew_id)
);
create index on public.favorite_crews (crew_id);
alter table public.favorite_crews enable row level security;
-- Only crews I am in can be favorited.
create policy favorite_crews_own on public.favorite_crews for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.is_crew_member(crew_id));

-- New match at a favorite pitch, or opened by the owner of a favorite crew → one notification,
-- at most one per user per hour however many matches open. Blocks and women-only respected.
create or replace function public.notify_favorites()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.notifications (user_id, type, title, body, data)
  select u.user_id, 'fav_match', 'Favorilerinde yeni maç',
    format('%s · %s', pt.name, to_char(new.starts_at at time zone 'Europe/Istanbul', 'DD.MM HH24:MI')),
    jsonb_build_object('match_id', new.id)
  from (select user_id from public.favorite_pitches where pitch_id = new.pitch_id
        union
        select fc.user_id from public.favorite_crews fc join public.crews c on c.id = fc.crew_id
        where c.owner_id = new.organizer_id) u
  join public.profiles pr on pr.id = u.user_id and pr.deleted_at is null
  join public.pitches pt on pt.id = new.pitch_id
  where u.user_id <> new.organizer_id
    and (not new.women_only or pr.gender = 'female')
    and not exists (select 1 from public.blocks b
      where (b.blocker_id = u.user_id and b.blocked_id = new.organizer_id)
         or (b.blocker_id = new.organizer_id and b.blocked_id = u.user_id))
    and not exists (select 1 from public.notifications n
      where n.user_id = u.user_id and n.type = 'fav_match' and n.created_at > now() - interval '1 hour');
  return null;
end $$;
revoke execute on function public.notify_favorites() from public, anon, authenticated;
create trigger matches_notify_favorites after insert on public.matches
  for each row execute function public.notify_favorites();

-- ---------------------------------------------------------------- match chat
create table public.match_messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index on public.match_messages (match_id, created_at);
alter table public.match_messages enable row level security;

-- In the chat: the organizer, or anyone holding a seat (held/reserved/checked-in).
create or replace function public.in_match_chat(p_match uuid, p_user uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.matches where id = p_match and organizer_id = p_user)
      or exists (select 1 from public.participants where match_id = p_match and user_id = p_user
                 and status in ('held', 'reserved', 'checked_in'))
$$;
revoke execute on function public.in_match_chat(uuid, uuid) from public, anon;
grant execute on function public.in_match_chat(uuid, uuid) to authenticated;

-- Reads (and realtime) via RLS; messages from people I blocked are hidden.
create policy match_messages_read on public.match_messages for select to authenticated
  using (public.in_match_chat(match_id, auth.uid())
         and not exists (select 1 from public.blocks b where b.blocker_id = auth.uid() and b.blocked_id = match_messages.user_id));

create or replace function public.send_match_message(p_match_id uuid, p_body text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_body text := trim(coalesce(p_body, ''));
  v_id uuid;
begin
  if not public.in_match_chat(p_match_id, v_user) then raise exception 'not_in_match'; end if;
  if (select status from public.matches where id = p_match_id) = 'cancelled' then raise exception 'match_cancelled'; end if;
  if char_length(v_body) not between 1 and 1000 then raise exception 'invalid_message'; end if;
  if (select count(*) from public.match_messages where user_id = v_user and created_at > now() - interval '1 minute') >= 20 then
    raise exception 'rate_limited';
  end if;
  insert into public.match_messages (match_id, user_id, body) values (p_match_id, v_user, v_body) returning id into v_id;
  return v_id;
end $$;
revoke execute on function public.send_match_message(uuid, text) from public, anon, authenticated;
grant execute on function public.send_match_message(uuid, text) to authenticated;

alter publication supabase_realtime add table public.match_messages;
