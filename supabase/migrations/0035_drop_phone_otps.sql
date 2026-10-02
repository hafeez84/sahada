-- The SMS code log for pitch phones (0024) is unused since 0034, and so are the Vonage keys
-- (sign-in SMS moved to Twilio Verify, configured in Supabase Auth).
drop table public.phone_otps;
delete from private.secrets where key like 'VONAGE%';
