# Tracking plan

**Decision for launch: no analytics SDK.** The database already records almost every event that matters (sign-ups, joins, check-ins, ratings, matches), so measure there: Supabase SQL + Yönetim → Metrik. Add one small table for the few client-only events. A third-party SDK (PostHog, Firebase Analytics) means a KVKK notice change and store privacy labels; add it in wave 2 only if funnels inside screens are needed.

## Questions → events

| Decision | Question | Events |
|---|---|---|
| Spend per channel | Which source brings players who play? | `source_answered` → `first_checkin` |
| City gate | Are there enough matches? | `match_created`, `match_filled` |
| Product | Where do new players drop? | `signup_completed` → `match_viewed` → `seat_joined` → `checked_in` |
| Retention | Do they come back? | `checked_in` (2nd within 14 days), `match_repeated`, `crew_saved` |
| Trust | Who doesn't show? | `marked_no_show`, `player_removed` |
| Growth loop | Do links bring people? | `match_shared` → `seat_joined` with `ref` |

## Event table (object_action)

| Event | Where it's recorded | Properties | Status |
|---|---|---|---|
| `signup_completed` | `profiles` insert | city, created_at | Exists |
| `source_answered` | new column `profiles.source` (one-tap after sign-up) | value from a fixed list | **Build (1 day)** |
| `match_created` | `matches` insert | city, format, price, is_private | Exists |
| `seat_joined` / `seat_left` | `participants` status changes | match, team, `ref` (new) | Exists; `ref` to add |
| `match_filled` | match reaches `min_players` (status confirmed) | time to fill | Exists |
| `checked_in` | `participants.status = checked_in`, `checkin_method` | location / organizer | Exists |
| `marked_no_show` | `participants.status = no_show` | | Exists |
| `player_removed` | status `removed` | | Exists |
| `rating_submitted` | `ratings` insert | | Exists |
| `crew_saved`, `match_repeated` | crews table, repeat flag | | Exists (check repeat is flagged) |
| `match_viewed` | new `app_events` table (client insert, own rows only, no PII) | match_id | **Build (0.5 day)** |
| `match_shared` | `app_events` | channel (whatsapp, sms, copy, sheet) | **Build** |
| `push_opened` | `app_events` from the notification response | notification type | **Build** |

`app_events(user_id, name, props jsonb, created_at)` with RLS insert-own only; delete with the account (KVKK); 12-month retention job.

## Attribution links

- Play: `https://play.google.com/store/apps/details?id=app.sahada.mobile&referrer=utm_source%3D<src>%26utm_medium%3D<med>%26utm_campaign%3D<camp>` (Play Console install reports by campaign).
- App Store: campaign links with `pt` and `ct` tokens (App Store Connect → App Analytics → Campaigns).
- Naming: `utm_source` = instagram / tiktok / malatyainonumezun / poster-sampiyon; `utm_medium` = paid / organic / partner / qr; `utm_campaign` = malatya_launch_2026q4.
- The in-app "Bizi nereden duydun?" is the source of truth when store numbers and ad dashboards disagree.

## Dashboard

Yönetim → Metrik already shows fill rate, 14-day repeat, no-show. Add: per-city filter, per-source first matches, weekly matches played. Monday SQL queries in `founder/metrics-dashboard.md`.

## Privacy

No phone numbers or names in `app_events`; crash data in Sentry without user geo (the Sentry scrubbing rule is on your todo list); everything deletable with the account.
