-- 10n: owners open matches (AI ile maç kur), not empty hours. The Monday reminder (0068) now looks for
-- upcoming matches at the pitch and asks for matches. Posted hours (pitch_slots) stay in the schema for
-- old rows; the app no longer posts or shows them.
create or replace function public.run_owner_week_reminder()
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in
    select p.id from public.pitches p
    where exists (select 1 from public.pitch_owners o where o.pitch_id = p.id and o.status = 'verified')
      and not exists (select 1 from public.matches m where m.pitch_id = p.id and m.status not in ('cancelled', 'draft')
                        and m.starts_at > now() and m.starts_at < now() + interval '7 days')
  loop
    perform public.notify_pitch_owners(r.id, 'owner_post_hours', 'Bu haftanın maçlarını aç',
      'Söyle ya da programının fotoğrafını çek: AI maçlarını hazırlasın, oyuncular katılsın.');
  end loop;
end $$;
revoke execute on function public.run_owner_week_reminder() from public, anon, authenticated;
