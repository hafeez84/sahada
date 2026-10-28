-- 10m leftovers: the owner match shows its price, the publish push names only what was prepared,
-- and the Monday "open your hours" push goes to every verified pitch, not only Partner ones.

-- owner_match_row (0066) + the pitch fee and the seat price.
create or replace function public.owner_match_row(m public.matches)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('id', m.id, 'startsAt', m.starts_at, 'endsAt', m.ends_at, 'field', m.field_label,
    'status', m.status, 'format', m.format, 'capacity', m.capacity, 'minPlayers', m.min_players,
    'ownerHosted', m.owner_hosted, 'bookedHour', m.booked_hour, 'kadroBende', m.kadro_bende, 'fillBy', m.fill_by,
    'seats', public.seats_confirmed(m.id), 'pitchPriceKurus', m.pitch_price_kurus, 'seatPriceKurus', m.seat_price_kurus,
    'checkedIn', (select count(*) from public.participants p where p.match_id = m.id and p.status = 'checked_in'),
    'organizer', case when m.owner_hosted then null else (select jsonb_build_object('id', o.id,
        'name', o.first_name || ' ' || left(o.last_name, 1) || '.',
        'phone', case when m.booked_hour then (select '+' || ltrim(u.phone, '+') from auth.users u where u.id = o.id) end,
        'attendancePct', round(o.reliability * 100)::int)
      from public.profiles o where o.id = m.organizer_id) end)
$$;
revoke execute on function public.owner_match_row(public.matches) from public, anon, authenticated;

-- publish_drafts (0066), body without "0 boş saat" / "0 maç".
create or replace function public.publish_drafts(p_pitch_id uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_m public.matches; v_hours int; v_matches int := 0;
begin
  delete from public.pitch_slots where pitch_id = p_pitch_id and created_by = p_user and pending and match_id is null and starts_at <= now();
  update public.pitch_slots set pending = false where pitch_id = p_pitch_id and created_by = p_user and pending;
  get diagnostics v_hours = row_count;
  for v_m in select * from public.matches where pitch_id = p_pitch_id and organizer_id = p_user and status = 'draft' order by starts_at loop
    if v_m.join_deadline <= now() or exists (select 1 from public.matches o
        where o.pitch_id = v_m.pitch_id and o.field_label = v_m.field_label and o.id <> v_m.id
          and o.status in ('open', 'booking', 'confirmed') and tstzrange(o.starts_at, o.ends_at) && tstzrange(v_m.starts_at, v_m.ends_at)) then
      update public.matches set status = 'cancelled' where id = v_m.id;
    else
      update public.matches set status = 'open' where id = v_m.id;
      perform public.run_lifecycle_for_match(v_m.id);
      v_matches := v_matches + 1;
    end if;
  end loop;
  if v_hours + v_matches > 0 then
    perform public.notify(p_user, 'owner_published', 'Hazırladıkların yayında',
      concat_ws(' ve ', case when v_hours > 0 then v_hours || ' boş saat' end, case when v_matches > 0 then v_matches || ' maç' end) || ' artık oyunculara açık.', jsonb_build_object('pitch_id', p_pitch_id));
  end if;
end $$;
revoke execute on function public.publish_drafts(uuid, uuid) from public, anon, authenticated;

-- run_owner_week_reminder (0063) without the Partner filter.
create or replace function public.run_owner_week_reminder()
returns void language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in
    select p.id from public.pitches p
    where exists (select 1 from public.pitch_owners o where o.pitch_id = p.id and o.status = 'verified')
      and not exists (select 1 from public.pitch_slots s where s.pitch_id = p.id and s.starts_at > now() and s.starts_at < now() + interval '7 days')
  loop
    perform public.notify_pitch_owners(r.id, 'owner_post_hours', 'Bu haftanın boş saatlerini aç',
      'Boş saatlerini Sahada''ya aç, oyuncular doğrudan rezervasyon yapsın.');
  end loop;
end $$;
revoke execute on function public.run_owner_week_reminder() from public, anon, authenticated;
