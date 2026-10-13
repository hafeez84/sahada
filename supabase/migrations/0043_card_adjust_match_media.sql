-- 1. Players tune their own starting card: points move between the six attributes (each -10..10,
--    summing to 0), so "fast but can't shoot" is allowed and "better at everything" is not. The
--    overall stays what the level gives; teammates' skill ratings keep pulling the card after that.
-- 2. Organizers add photos and short videos to a match (public bucket, organizer-only uploads).

-- ---------------------------------------------------------------- card adjustments
create or replace function public.card_adjust_ok(j jsonb) returns boolean
language sql immutable set search_path = public as $$
  select jsonb_typeof(j) = 'object' and coalesce((
    select bool_and(e.key in ('pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical')
                    and case when jsonb_typeof(e.value) = 'number'
                             then (e.value)::numeric between -10 and 10 and (e.value)::numeric = trunc((e.value)::numeric)
                             else false end)
       and sum(case when jsonb_typeof(e.value) = 'number' then (e.value)::numeric else 0 end) = 0
    from jsonb_each(case when jsonb_typeof(j) = 'object' then j else '{}' end) e), true)
$$;

-- Written by the player like the rest of their profile row (profiles_self_update); the check is the guard.
alter table public.profiles add column card_adjust jsonb not null default '{}'
  constraint card_adjust_valid check (public.card_adjust_ok(card_adjust));

-- player_card (0033) + the player's own adjustment on top of the level start and position nudge.
create or replace function public.player_card(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_prof public.profiles;
  v_base int;
  v_pos position_t;
  v_attrs jsonb := '{}';
  v_sum int := 0;
  a text;
  v_nudge int;
  v_total numeric;
  v_n int;
  v_val int;
  v_raters int;
begin
  select * into v_prof from public.profiles where id = p_user and deleted_at is null;
  if v_prof.id is null then return null; end if;
  v_base := case v_prof.level when 'beginner' then 55 when 'advanced' then 82 else 70 end;
  v_pos := coalesce(v_prof.positions[1], v_prof.position);

  foreach a in array array['pace', 'shooting', 'passing', 'dribbling', 'defending', 'physical'] loop
    v_nudge := case
      when v_pos = 'forward' and a = 'shooting' then 6 when v_pos = 'forward' and a in ('pace', 'dribbling') then 3
      when v_pos = 'forward' and a = 'defending' then -6
      when v_pos = 'midfielder' and a = 'passing' then 6 when v_pos = 'midfielder' and a = 'dribbling' then 3
      when v_pos = 'defender' and a = 'defending' then 6 when v_pos = 'defender' and a = 'physical' then 3
      when v_pos = 'defender' and a = 'shooting' then -4
      when v_pos = 'goalkeeper' and a in ('defending', 'physical') then 4
      when v_pos = 'goalkeeper' and a in ('shooting', 'dribbling') then -8
      else 0 end + coalesce((v_prof.card_adjust ->> a)::int, 0);
    execute format($q$
      select coalesce(sum(case r.%1$I when 1 then 40 when 2 then 55 when 3 then 70 when 4 then 82 when 5 then 94 end), 0),
             count(r.%1$I)
      from public.ratings r
      where r.ratee_id = $1 and r.%1$I is not null
        and not (
          (select count(*) from public.ratings x where x.rater_id = r.rater_id and x.ratee_id = $1 and x.fair_play = 5) >= 3
          and (select count(*) from public.ratings y where y.rater_id = $1 and y.ratee_id = r.rater_id and y.fair_play = 5) >= 3
          and (select count(distinct z.rater_id) from public.ratings z where z.ratee_id = $1 and z.rater_id <> r.rater_id) < 2)
    $q$, a) into v_total, v_n using p_user;
    v_val := greatest(30, least(99, round(((v_base + v_nudge) * 5 + v_total) / (5 + v_n))::int));
    v_attrs := v_attrs || jsonb_build_object(a, v_val);
    v_sum := v_sum + v_val;
  end loop;

  select count(distinct rater_id) into v_raters from public.ratings
   where ratee_id = p_user and coalesce(pace, shooting, passing, dribbling, defending, physical) is not null;

  return jsonb_build_object('overall', round(v_sum / 6.0)::int, 'position', v_pos,
    'attrs', v_attrs, 'raters', v_raters);
end $$;
revoke execute on function public.player_card(uuid) from public, anon, authenticated;
grant execute on function public.player_card(uuid) to authenticated;

-- ---------------------------------------------------------------- match photos and videos
-- Path: <match id>/<file>. Public bucket: the files load by URL, as the match itself loads for
-- anyone holding its id. Nobody lists the bucket (that would reveal private matches' ids):
-- match_media() names one match's files. Only the organizer uploads, at most 6 per match.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('match-media', 'match-media', true, 52428800, array['image/webp', 'image/jpeg', 'video/mp4', 'video/quicktime'])
on conflict (id) do nothing;

-- I organize the match named by the path's first folder.
create or replace function public.organizes_match_path(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select (storage.foldername(p_name))[1] ~ '^[0-9a-f-]{36}$'
     and exists (select 1 from public.matches where id = ((storage.foldername(p_name))[1])::uuid and organizer_id = auth.uid())
$$;
revoke execute on function public.organizes_match_path(text) from public, anon;
grant execute on function public.organizes_match_path(text) to authenticated;

-- ...and it has fewer than 6 files yet.
create or replace function public.match_media_slot(p_name text)
returns boolean language sql stable security definer set search_path = public as $$
  select public.organizes_match_path(p_name)
     and (select count(*) from storage.objects o
           where o.bucket_id = 'match-media' and o.name like (storage.foldername(p_name))[1] || '/%') < 6
$$;
revoke execute on function public.match_media_slot(text) from public, anon;
grant execute on function public.match_media_slot(text) to authenticated;

-- A match's files, oldest first (names start with the upload time).
create or replace function public.match_media(p_match_id uuid)
returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(o.name order by o.name), '{}') from storage.objects o
   where o.bucket_id = 'match-media' and o.name like p_match_id::text || '/%'
$$;
revoke execute on function public.match_media(uuid) from public, anon;
grant execute on function public.match_media(uuid) to authenticated;

-- The organizer reads their own match's files (an upload returns its row); others use match_media().
create policy match_media_own on storage.objects for select to authenticated
  using (bucket_id = 'match-media' and public.organizes_match_path(name));
create policy match_media_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'match-media' and public.match_media_slot(name));
