-- On/off switches the app reads with useAppFlag (true shows, false hides; Supabase table editor > app_config).
--   oyunda             Kartım and player profiles: the Oyunda card (games and gamer tags)
--   explore_cameras    Keşfet: the live-camera pitches row
--   share_card         Kartım: the "Kartını paylaş" link
--   signup_owner_role  Sign-up: the "Saha yöneticisiyim" choice (off = the role step is skipped, everyone signs up as a player)
insert into public.app_config(key, value) values
  ('oyunda', 'true'), ('explore_cameras', 'true'), ('share_card', 'true'), ('signup_owner_role', 'true')
on conflict (key) do nothing;
