-- Sahada is 18+ (terms §2), was 16+ in 0039. Same trigger, new lower bound; nothing else changes.
-- ponytail: birth year only, so someone turning 18 later this year passes; ask the full date if a lawyer wants it exact.
create or replace function public.check_birth_year()
returns trigger language plpgsql set search_path = public as $$
begin
  if (tg_op = 'INSERT' or new.birth_year is distinct from old.birth_year)
     and (new.birth_year is null
          or extract(year from now())::int - new.birth_year not between 18 and 99) then
    raise exception 'invalid_birth_year';
  end if;
  return new;
end $$;
