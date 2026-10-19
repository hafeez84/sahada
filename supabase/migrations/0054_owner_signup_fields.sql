-- Sign-up "Halı saha işletmecisiyim" (10i, 2026-10-19): an owner claims their pitch and names its fields
-- (Saha 1, A, …) in the same step. The names wait on the claim and become the pitch's field_labels
-- (and pitch_count) when an admin verifies it; until then the pitch is unchanged.
alter table public.pitch_owners add column field_labels text[] not null default '{}';

-- 0020's claim_pitch plus p_field_labels: 0–20 names, 1–20 characters each, no repeats (any case).
drop function public.claim_pitch(uuid, text);
create function public.claim_pitch(p_pitch_id uuid, p_note text default null, p_field_labels text[] default '{}')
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
        status = case when public.pitch_owners.status = 'verified' then 'verified' else 'pending' end;
end $$;
revoke execute on function public.claim_pitch(uuid, text, text[]) from public, anon, authenticated;
grant execute on function public.claim_pitch(uuid, text, text[]) to authenticated;

-- 0020's admin_review_claim; approving also applies the field names sent with the claim.
create or replace function public.admin_review_claim(p_pitch_id uuid, p_user_id uuid, p_approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare v_labels text[];
begin
  if not public.is_admin() then raise exception 'not_admin'; end if;
  update public.pitch_owners set status = case when p_approve then 'verified' else 'rejected' end,
         verified_at = case when p_approve then now() end
   where pitch_id = p_pitch_id and user_id = p_user_id and status = 'pending'
  returning field_labels into v_labels;
  if not found then raise exception 'not_pending'; end if;
  if p_approve then
    update public.pitches set status = 'approved', verified_at = coalesce(verified_at, now()), updated_at = now()
     where id = p_pitch_id and status in ('pending', 'unverified', 'approved');
    if cardinality(v_labels) > 0 then
      update public.pitches set field_labels = v_labels, pitch_count = cardinality(v_labels), updated_at = now() where id = p_pitch_id;
    end if;
    perform public.notify(p_user_id, 'owner_verified', 'Saha sahipliğin onaylandı',
      'Artık sahanın bilgilerini düzenleyebilir ve saha sahibi olarak maç kurabilirsin.', jsonb_build_object('pitch_id', p_pitch_id));
  end if;
end $$;
