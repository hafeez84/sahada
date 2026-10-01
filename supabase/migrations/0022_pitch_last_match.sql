-- Create flow: picking a pitch pre-fills the form from the last match played there
-- (format + hourly pitch price), so organizers don't retype what the pitch charges.

create index if not exists matches_pitch_starts_idx on public.matches (pitch_id, starts_at desc);

create or replace function public.get_pitch(p_id uuid, p_lat float8, p_lng float8)
returns jsonb language sql stable security definer set search_path = public as $$
  select public.pitch_json(p, p_lat, p_lng) || jsonb_build_object('lastMatch', (
    select jsonb_build_object('format', m.format, 'pitchPriceKurus', m.pitch_price_kurus)
    from public.matches m
    where m.pitch_id = p.id and m.status <> 'cancelled'
    order by m.starts_at desc
    limit 1))
  from public.pitches p
  where p.id = p_id and (p.status in ('approved', 'unverified') or p.created_by = auth.uid())
$$;
revoke execute on function public.get_pitch(uuid, float8, float8) from public, anon, authenticated;
grant execute on function public.get_pitch(uuid, float8, float8) to authenticated;
