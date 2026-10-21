-- 10l (2026-10-21): several owners per pitch. The admin approves a pitch's first claim; that owner
-- is the Sahip. Later claims go to the Sahip (Onayla/Reddet) and become Yönetici. Yöneticis run the
-- pitch day to day; only the Sahip (or an admin) approves and removes people. Partner is set by admins.

alter table public.pitch_owners
  add column role text not null default 'yonetici' check (role in ('sahip', 'yonetici')),
  add column escalated boolean not null default false;
create unique index pitch_owners_one_sahip on public.pitch_owners (pitch_id) where role = 'sahip' and status = 'verified';

create or replace function public.is_pitch_sahip(p_pitch_id uuid, p_user uuid default auth.uid())
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.pitch_owners
    where pitch_id = p_pitch_id and user_id = p_user and status = 'verified' and role = 'sahip')
$$;
revoke execute on function public.is_pitch_sahip(uuid, uuid) from public, anon, authenticated;

-- The pitch's verified owners (all of them get the pitch's pushes).
create or replace function public.notify_pitch_owners(p_pitch_id uuid, p_type text, p_title text, p_body text, p_data jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  select public.notify(o.user_id, p_type, p_title, p_body, p_data || jsonb_build_object('pitch_id', p_pitch_id))
  from public.pitch_owners o join public.profiles pr on pr.id = o.user_id and pr.deleted_at is null
  where o.pitch_id = p_pitch_id and o.status = 'verified'
$$;
revoke execute on function public.notify_pitch_owners(uuid, text, text, text, jsonb) from public, anon, authenticated;

-- 0054's claim_pitch; a pitch that already has a Sahip sends the claim to him.
create or replace function public.claim_pitch(p_pitch_id uuid, p_note text default null, p_field_labels text[] default '{}')
returns void language plpgsql security definer set search_path = public as $$
declare v_labels text[] := (select coalesce(array_agg(trim(l)), '{}') from unnest(coalesce(p_field_labels, '{}')) l);
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and deleted_at is null) then raise exception 'profile_required'; end if;
  if not exists (select 1 from public.pitches where id = p_pitch_id and status in ('approved', 'unverified', 'pending')) then
    raise exception 'pitch_not_available';
  end if;
  if cardinality(v_labels) > 20
     or exists (select 1 from unnest(v_labels) l where char_length(l) not between 1 and 20)
     or (select count(distinct lower(l)) from unnest(v_labels) l) <> cardinality(v_labels) then
    raise exception 'invalid_field_labels';
  end if;
  insert into public.pitch_owners (pitch_id, user_id, note, field_labels) values (p_pitch_id, auth.uid(), nullif(trim(p_note), ''), v_labels)
  on conflict (pitch_id, user_id) do update
    set note = excluded.note, field_labels = excluded.field_labels, created_at = now(),
        -- Claiming again after a Sahip said no goes to the admin ("Yönetime bildir").
        escalated = public.pitch_owners.status = 'rejected',
        status = case when public.pitch_owners.status = 'verified' then 'verified' else 'pending' end;
  if exists (select 1 from public.pitch_owners where pitch_id = p_pitch_id and role = 'sahip' and status = 'verified' and user_id <> auth.uid())
     and exists (select 1 from public.pitch_owners where pitch_id = p_pitch_id and user_id = auth.uid() and status = 'pending' and not escalated) then
    perform public.notify(o.user_id, 'owner_claim', 'Yeni yönetici isteği',
      format('%s %s · %s için yönetici olmak istiyor.', pr.first_name, left(pr.last_name, 1) || '.', pt.name),
      jsonb_build_object('pitch_id', p_pitch_id))
    from public.pitch_owners o, public.profiles pr, public.pitches pt
    where o.pitch_id = p_pitch_id and o.role = 'sahip' and o.status = 'verified'
      and pr.id = auth.uid() and pt.id = p_pitch_id;
  end if;
end $$;

-- Approving: Sahip when the pitch has none (and the claim's field names apply), otherwise Yönetici.
create or replace function public.approve_claim(p_pitch_id uuid, p_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare v_labels text[]; v_sahip boolean := not exists (
  select 1 from public.pitch_owners where pitch_id = p_pitch_id and role = 'sahip' and status = 'verified');
begin
  update public.pitch_owners set status = 'verified', verified_at = now(), escalated = false,
         role = case when v_sahip then 'sahip' else 'yonetici' end
   where pitch_id = p_pitch_id and user_id = p_user_id and status = 'pending'
  returning field_labels into v_labels;
  if not found then raise exception 'not_pending'; end if;
  update public.pitches set status = 'approved', verified_at = coalesce(verified_at, now()), updated_at = now()
   where id = p_pitch_id and status in ('pending', 'unverified', 'approved');
  if v_sahip and cardinality(v_labels) > 0 then
    update public.pitches set field_labels = v_labels, pitch_count = cardinality(v_labels), updated_at = now() where id = p_pitch_id;
  end if;
  perform public.notify(p_user_id, 'owner_verified', 'Saha sahipliğin onaylandı',
    'Artık sahanın bilgilerini düzenleyebilir ve saha sahibi olarak maç kurabilirsin.', jsonb_build_object('pitch_id', p_pitch_id));
end $$;
revoke execute on function public.approve_claim(uuid, uuid) from public, anon, authenticated;

create or replace function public.admin_review_claim(p_pitch_id uuid, p_user_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  if p_approve then perform public.approve_claim(p_pitch_id, p_user_id);
  else
    update public.pitch_owners set status = 'rejected', escalated = false
     where pitch_id = p_pitch_id and user_id = p_user_id and status = 'pending';
    if not found then raise exception 'not_pending'; end if;
  end if;
end $$;

create or replace function public.owner_review_claim(p_pitch_id uuid, p_user_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_pitch_sahip(p_pitch_id) then raise exception 'not_sahip'; end if;
  if p_approve then perform public.approve_claim(p_pitch_id, p_user_id);
  else
    update public.pitch_owners set status = 'rejected'
     where pitch_id = p_pitch_id and user_id = p_user_id and status = 'pending';
    if not found then raise exception 'not_pending'; end if;
    perform public.notify(p_user_id, 'owner_rejected', 'Yönetici isteğin reddedildi',
      'Sahanın sahibi isteğini onaylamadı. Bir yanlışlık varsa sahayı yeniden talep et; talebin Sahada ekibine gider.', jsonb_build_object('pitch_id', p_pitch_id));
  end if;
end $$;
revoke execute on function public.owner_review_claim(uuid, uuid, boolean) from public, anon, authenticated;
grant execute on function public.owner_review_claim(uuid, uuid, boolean) to authenticated;

-- A rejected claimant says he is the real owner: back to pending, flagged for the admin.
create or replace function public.escalate_claim(p_pitch_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.pitch_owners set status = 'pending', escalated = true, created_at = now()
   where pitch_id = p_pitch_id and user_id = auth.uid() and status = 'rejected';
  if not found then raise exception 'not_rejected'; end if;
end $$;
revoke execute on function public.escalate_claim(uuid) from public, anon, authenticated;
grant execute on function public.escalate_claim(uuid) to authenticated;

-- The Sahip removes a Yönetici; an admin removes anyone (a Sahip only by an admin).
create or replace function public.owner_remove(p_pitch_id uuid, p_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_admin() or (public.is_pitch_sahip(p_pitch_id) and p_user_id <> auth.uid())) then raise exception 'not_sahip'; end if;
  delete from public.pitch_owners where pitch_id = p_pitch_id and user_id = p_user_id
    and (public.is_admin() or role = 'yonetici');
  if not found then raise exception 'not_found'; end if;
end $$;
revoke execute on function public.owner_remove(uuid, uuid) from public, anon, authenticated;
grant execute on function public.owner_remove(uuid, uuid) to authenticated;

create or replace function public.admin_set_sahip(p_pitch_id uuid, p_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  update public.pitch_owners set role = 'yonetici' where pitch_id = p_pitch_id and role = 'sahip';
  update public.pitch_owners set role = 'sahip', status = 'verified', verified_at = coalesce(verified_at, now()), escalated = false
   where pitch_id = p_pitch_id and user_id = p_user_id;
  if not found then raise exception 'not_found'; end if;
end $$;
revoke execute on function public.admin_set_sahip(uuid, uuid) from public, anon, authenticated;
grant execute on function public.admin_set_sahip(uuid, uuid) to authenticated;

create or replace function public.admin_set_partner(p_pitch_id uuid, p_partner boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  update public.pitches set is_partner = p_partner, updated_at = now() where id = p_pitch_id;
  if not found then raise exception 'not_found'; end if;
end $$;
revoke execute on function public.admin_set_partner(uuid, boolean) from public, anon, authenticated;
grant execute on function public.admin_set_partner(uuid, boolean) to authenticated;

-- Owner mode → Profil: the pitch's people. Pending claims are listed for the Sahip only.
create or replace function public.pitch_team(p_pitch_id uuid)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.manages_pitch(p_pitch_id) then raise exception 'not_owner'; end if;
  return jsonb_build_object(
    'iAmSahip', public.is_pitch_sahip(p_pitch_id),
    'owners', coalesce((select jsonb_agg(jsonb_build_object('userId', o.user_id, 'name', pr.first_name || ' ' || pr.last_name,
        'role', o.role, 'me', o.user_id = auth.uid()) order by o.role = 'yonetici', o.verified_at)
      from public.pitch_owners o join public.profiles pr on pr.id = o.user_id and pr.deleted_at is null
      where o.pitch_id = p_pitch_id and o.status = 'verified'), '[]'),
    'claims', case when public.is_pitch_sahip(p_pitch_id) then coalesce((select jsonb_agg(jsonb_build_object(
        'userId', o.user_id, 'name', pr.first_name || ' ' || pr.last_name, 'note', o.note, 'createdAt', o.created_at) order by o.created_at)
      from public.pitch_owners o join public.profiles pr on pr.id = o.user_id and pr.deleted_at is null
      where o.pitch_id = p_pitch_id and o.status = 'pending' and not o.escalated), '[]') else '[]'::jsonb end
  );
end $$;
revoke execute on function public.pitch_team(uuid) from public, anon, authenticated;
grant execute on function public.pitch_team(uuid) to authenticated;

-- A deleted account leaves its pitches; a Sahip hands over to the longest-serving Yönetici.
create or replace function public.owner_handover()
returns trigger language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select pitch_id from public.pitch_owners where user_id = new.id and role = 'sahip' and status = 'verified' loop
    delete from public.pitch_owners where pitch_id = r.pitch_id and user_id = new.id;
    update public.pitch_owners set role = 'sahip'
     where (pitch_id, user_id) = (select pitch_id, user_id from public.pitch_owners
       where pitch_id = r.pitch_id and status = 'verified' and role = 'yonetici' order by verified_at, user_id limit 1);
  end loop;
  delete from public.pitch_owners where user_id = new.id;
  return null;
end $$;
revoke execute on function public.owner_handover() from public, anon, authenticated;
create trigger profiles_owner_handover after update of deleted_at on public.profiles
  for each row when (old.deleted_at is null and new.deleted_at is not null) execute function public.owner_handover();

-- admin_queue (0032) + atSahip / escalated on each claim: the admin sees every claim and may act any
-- time; atSahip ones wait for the pitch's Sahip first, escalated ones are disputes for the admin.
create or replace function public.admin_queue()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  return jsonb_build_object(
    'pitches', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'name', p.name, 'city', p.city, 'district', p.district, 'phone', p.phone,
        'phoneVerified', p.phone_verified_at is not null,
        'address', p.address, 'indoor', p.indoor, 'isPublic', p.is_public,
        'lat', p.lat, 'lng', p.lng, 'createdAt', p.created_at,
        'by', (select first_name || ' ' || left(last_name, 1) || '.' from public.profiles where id = p.created_by),
        'byPhone', (select u.phone from auth.users u where u.id = p.created_by),
        'nearby', (select count(*) from public.pitches q where q.id <> p.id and q.status in ('approved', 'unverified')
                    and public.haversine_m(p.lat, p.lng, q.lat, q.lng) <= 150))
      order by p.created_at) from public.pitches p where p.status = 'pending'), '[]'),
    'claims', coalesce((select jsonb_agg(jsonb_build_object(
        'pitchId', p.id, 'pitchName', p.name, 'city', p.city, 'pitchPhone', p.phone,
        'userId', o.user_id, 'note', o.note, 'createdAt', o.created_at,
        'user', (select first_name || ' ' || last_name from public.profiles where id = o.user_id),
        'userPhone', (select u.phone from auth.users u where u.id = o.user_id),
        'atSahip', not o.escalated and exists (select 1 from public.pitch_owners s
          where s.pitch_id = o.pitch_id and s.role = 'sahip' and s.status = 'verified'),
        'escalated', o.escalated)
      order by o.escalated desc, o.created_at) from public.pitch_owners o join public.pitches p on p.id = o.pitch_id where o.status = 'pending'), '[]'),
    'reports', coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'pitchId', p.id, 'pitchName', p.name, 'city', p.city, 'reason', r.reason,
        'details', r.details, 'createdAt', r.created_at,
        'count', (select count(*) from public.pitch_reports r2 where r2.pitch_id = p.id and r2.status = 'open'))
      order by r.created_at) from public.pitch_reports r join public.pitches p on p.id = r.pitch_id where r.status = 'open'), '[]'),
    'userReports', coalesce((select jsonb_agg(jsonb_build_object(
        'id', r.id, 'reason', r.reason, 'details', r.details, 'matchId', r.match_id, 'createdAt', r.created_at,
        'reportedId', r.reported_id,
        'reported', (select first_name || ' ' || last_name from public.profiles where id = r.reported_id),
        'reportedPhone', (select u.phone from auth.users u where u.id = r.reported_id),
        'reporter', (select first_name || ' ' || last_name from public.profiles where id = r.reporter_id),
        'count', (select count(*) from public.reports r2 where r2.reported_id = r.reported_id and r2.status = 'open'))
      order by r.created_at) from public.reports r where r.status = 'open'), '[]'),
    'accounts', coalesce((select jsonb_agg(jsonb_build_object(
        'userId', p.id, 'name', p.first_name || ' ' || p.last_name, 'banned', p.is_banned,
        'phone', (select u.phone from auth.users u where u.id = p.id),
        'score', coalesce(rs.score, 0), 'reasons', coalesce(rs.reasons, '[]'), 'updatedAt', rs.updated_at)
      order by rs.score desc nulls last) from public.profiles p left join public.risk_scores rs on rs.user_id = p.id
      where (p.is_on_hold or p.is_banned) and p.deleted_at is null), '[]')
  );
end $$;
