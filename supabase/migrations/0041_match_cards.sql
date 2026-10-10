-- Card overall per player for the match lobby (FIFA design: each slot shows the player's OVR).
-- Kept out of match_json(): lists call that for every match, and player_card() costs six
-- aggregate queries per player. The lobby asks once per match.
create or replace function public.match_cards(p_match_id uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(part.user_id, (public.player_card(part.user_id) ->> 'overall')::int), '{}'::jsonb)
  from public.participants part
  where part.match_id = p_match_id and part.status in ('held', 'reserved', 'checked_in', 'no_show')
$$;
revoke execute on function public.match_cards(uuid) from public, anon, authenticated;
grant execute on function public.match_cards(uuid) to authenticated;
