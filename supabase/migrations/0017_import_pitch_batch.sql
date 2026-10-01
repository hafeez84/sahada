-- Phase 9B: bulk import from scripts/import_pitches.py (service role only).
-- Rules: new source ids insert as `unverified`; re-imports refresh only rows nobody verified and
-- never overwrite a phone confirmed by a user/organizer/owner; an import that duplicates a
-- hand-added pitch (≤ 120 m and a similar name) is skipped instead of creating a twin.
create or replace function public.import_pitch_batch(p_rows jsonb)
returns jsonb language plpgsql security definer set search_path = public, extensions as $$
declare
  r jsonb;
  v_inserted int := 0;
  v_updated int := 0;
  v_skipped int := 0;
  v_id uuid;
begin
  for r in select * from jsonb_array_elements(p_rows) loop
    select id into v_id from public.pitches where source = r ->> 'source' and source_ref = r ->> 'source_ref';
    if v_id is not null then
      update public.pitches p set
        -- Fields a row leaves out keep their current value.
        name = coalesce(r ->> 'name', p.name), city = coalesce(r ->> 'city', p.city),
        district = coalesce(r ->> 'district', p.district), address = coalesce(r ->> 'address', p.address),
        lat = coalesce((r ->> 'lat')::float8, p.lat), lng = coalesce((r ->> 'lng')::float8, p.lng),
        indoor = coalesce((r ->> 'indoor')::boolean, p.indoor),
        source_confidence = coalesce((r ->> 'confidence')::real, p.source_confidence),
        phone = case when p.phone_source in ('user', 'organizer', 'owner') then p.phone else coalesce(r ->> 'phone', p.phone) end,
        phone_source = case when p.phone_source in ('user', 'organizer', 'owner') then p.phone_source
                            when r ->> 'phone' is not null then r ->> 'source' else p.phone_source end,
        updated_at = now()
      where p.id = v_id and p.verified_at is null;
      if found then v_updated := v_updated + 1; else v_skipped := v_skipped + 1; end if;
      continue;
    end if;

    if exists (
      select 1 from public.pitches p
      where p.source not in ('overture', 'osm')
        and public.haversine_m((r ->> 'lat')::float8, (r ->> 'lng')::float8, p.lat, p.lng) <= 120
        and similarity(lower(p.name), lower(r ->> 'name')) > 0.3
    ) then
      v_skipped := v_skipped + 1;
      continue;
    end if;

    insert into public.pitches (name, city, district, address, lat, lng, phone, phone_source, indoor,
        status, source, source_ref, source_confidence)
    values (r ->> 'name', r ->> 'city', r ->> 'district', r ->> 'address',
        (r ->> 'lat')::float8, (r ->> 'lng')::float8, r ->> 'phone',
        case when r ->> 'phone' is not null then r ->> 'source' end, coalesce((r ->> 'indoor')::boolean, false),
        'unverified', r ->> 'source', r ->> 'source_ref', (r ->> 'confidence')::real);
    v_inserted := v_inserted + 1;
  end loop;
  return jsonb_build_object('inserted', v_inserted, 'updated', v_updated, 'skipped', v_skipped);
end $$;
revoke execute on function public.import_pitch_batch(jsonb) from public, anon, authenticated;
grant execute on function public.import_pitch_batch(jsonb) to service_role;
