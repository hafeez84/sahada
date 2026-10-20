-- Google Maps data for pitches (decided 2026-10-20, overrides the earlier "no scraped Google data" rule).
-- Rows come from a one-off gosom/google-maps-scraper crawl, applied with a generated SQL file:
-- matched pitches get Google's pin, phone and rating; unmatched Google pitches insert as `unverified`.
-- Google's rating lives in its own columns: rating_avg / rating_count stay Sahada's own match ratings.

alter table public.pitches drop constraint pitches_source_check;
alter table public.pitches add constraint pitches_source_check
  check (source in ('overture', 'osm', 'user', 'owner', 'google'));

alter table public.pitches drop constraint pitches_phone_source_check;
alter table public.pitches add constraint pitches_phone_source_check
  check (phone_source in ('overture', 'osm', 'user', 'organizer', 'owner', 'google'));

alter table public.pitches
  add column google_rating numeric(2, 1) check (google_rating between 1 and 5),
  add column google_rating_count int not null default 0;
