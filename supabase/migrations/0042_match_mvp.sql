-- Maçın oyuncusu reveal (FIFA design, MotionMvp). Once the rating window has closed, the players of
-- a played match see who got the most MVP votes. Ties share the title, as mvp_count() counts them.
-- Before the window closes (or for anyone not in the match) the answer is null: no early peeking.
create or replace function public.match_mvp(p_match_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare
  v_m public.matches;
  v_top int;
begin
  select * into v_m from public.matches where id = p_match_id;
  if v_m.id is null or v_m.status <> 'played'
     or now() <= v_m.ends_at + make_interval(hours => public.cfg_int('rating_window_hours')) then
    return null;
  end if;
  if not exists (select 1 from public.participants where match_id = p_match_id and user_id = auth.uid())
     and v_m.organizer_id is distinct from auth.uid() then
    return null;
  end if;
  select max(n) into v_top from (select count(*)::int n from public.match_mvp_votes where match_id = p_match_id group by player_id) c;
  if v_top is null then return null; end if;
  return jsonb_build_object(
    'votes', v_top,
    'voters', (select count(*)::int from public.match_mvp_votes where match_id = p_match_id),
    'winners', (
      select jsonb_agg(jsonb_build_object('id', pr.id, 'firstName', pr.first_name, 'lastName', left(pr.last_name, 1)) order by pr.first_name)
      from (select player_id from public.match_mvp_votes where match_id = p_match_id group by player_id having count(*) = v_top) w
      join public.profiles pr on pr.id = w.player_id));
end $$;
revoke execute on function public.match_mvp(uuid) from public, anon, authenticated;
grant execute on function public.match_mvp(uuid) to authenticated;
