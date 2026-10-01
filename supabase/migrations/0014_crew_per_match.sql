-- "Bu grubu ekip olarak kaydet" twice on the same match created duplicate crews. One crew per
-- (owner, source match): a repeat call returns the existing crew.
alter table public.crews add column from_match_id uuid references public.matches(id);
create unique index crews_owner_match_uniq on public.crews(owner_id, from_match_id) where from_match_id is not null;

create or replace function public.create_crew_from_match(p_match_id uuid, p_name text)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_user uuid := auth.uid();
  v_id uuid;
  r record;
begin
  if not exists (select 1 from public.participants where match_id = p_match_id and user_id = v_user and status = 'checked_in') then
    raise exception 'not_checked_in';
  end if;

  select id into v_id from public.crews where owner_id = v_user and from_match_id = p_match_id;
  if v_id is not null then return v_id; end if;

  insert into public.crews(name, owner_id, from_match_id)
  values (coalesce(nullif(trim(p_name), ''), 'Ekip'), v_user, p_match_id) returning id into v_id;

  for r in select user_id from public.participants where match_id = p_match_id and status = 'checked_in' loop
    insert into public.crew_members(crew_id, user_id, added_by) values (v_id, r.user_id, v_user)
      on conflict (crew_id, user_id) do nothing;
    if r.user_id <> v_user then
      perform public.notify(r.user_id, 'crew_added', 'Ekibe eklendin', 'Bir ekibe eklendin.', jsonb_build_object('crew_id', v_id));
    end if;
  end loop;

  perform public.log_event(v_user, 'create_crew', p_match_id, jsonb_build_object('crew_id', v_id));
  return v_id;
end $$;
