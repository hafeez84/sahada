-- 10 more "Efsane hareketler" avatars (2026-10-18), same rules as 0047: faceless, no real players.
alter table public.profiles drop constraint profiles_avatar_check;
alter table public.profiles add constraint profiles_avatar_check
  check (avatar in ('bicycle', 'panenka', 'rabona', 'header', 'keeper', 'freekick', 'tackle', 'kneeslide',
                    'knuckle', 'dribble', 'rainbow', 'longshot', 'roulette', 'elastico', 'scorpion', 'stepover', 'cruyff', 'chip'));
