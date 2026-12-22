# Sahada — Build Plan (≈5 weeks, solo + Claude Code)

How to use this file
- Do phases in order. One phase per Claude Code session; run `/clear` between phases.
- Start each phase with the prompt in its box. Claude Code reads `CLAUDE.md` automatically; the prompt tells it which docs to open.
- Use plan mode first, approve the plan, then let it implement.
- A phase is done only when its acceptance criteria pass, `npx tsc --noEmit` and tests pass, and you have committed.

Week map
| Week | Phases |
|---|---|
| 0 (parallel, non-code) | Phase 0 accounts & legal |
| 1 | Phase 1 scaffold + design system · Phase 2 database + auth |
| 2 | Phase 3 pitches, create match, explore |
| 3 | Phase 4 reservations + payments · Phase 5 lifecycle engine + notifications |
| 4 | Phase 6 match day, ratings, crews · Phase 7 trust & safety |
| 5 | Phase 8 polish, legal, store builds, pilot launch |

---

## Phase 0 — Accounts, legal, data (you, not Claude Code; start day 1)

- [ ] Sole proprietorship (şahıs şirketi) registered — needed for iyzico live account and invoicing. Talk to a mali müşavir about e-arşiv invoices for service fees.
- [ ] iyzico merchant application (live approval takes time) + sandbox keys now.
- [ ] Supabase project (region closest to Turkey, e.g. Frankfurt). Enable phone auth, pg_cron.
- [ ] SMS provider for OTP: start with Twilio (Supabase built-in) for speed; later consider a Turkish provider via Supabase's custom SMS hook for cost. Check Turkish sender-ID rules.
- [ ] Apple Developer Program + Google Play Console accounts. Expo account (EAS).
- [x] Domain for share links: **sahada.top** (bought 2026-12-22; site in `web/` on Vercel). Earlier idea: (e.g. sahada.app — check availability) and trademark search at TÜRKPATENT for the final name. Search done 2026-10-20 ("sahada" içinde geçen, all classes: 47 records, no plain "Sahada"; closest: "sahadaş" 2026/075828 in 9/35/42, pending; "sahada buluşalım" 2023/160109 in 9; Mackolik's "sahadan" in 38). Next: a marka vekili's opinion and the filing (word + logo, classes 9, 41, 42).
- [ ] Lawyer-reviewed texts: KVKK Aydınlatma Metni, Açık Rıza, Kullanım Koşulları, Ön Bilgilendirme Formu, Mesafeli Hizmet Sözleşmesi, refund policy. İYS registration if you will send commercial messages.
- [ ] Pitch list for Malatya: name, phone, address, lat/lng, indoor/outdoor, typical hourly price (visit/call; do not scrape).
- [ ] Recruit 2–3 pitches willing to be "partner" for the pilot and ~20 goalkeepers/players for the launch WhatsApp group.

---

## Phase 1 — Scaffold + design system (DONE in the kit — verify on devices, day 1)

Already built in `apps/mobile`: Expo SDK 57 app, tokens, all components, all 30 screens with mock data and
navigation, Turkish strings, format helpers with tests, app icon/splash. Typecheck, tests and iOS + web bundles pass.
What's left is checking it on real simulators against the designs.

```text
Read CLAUDE.md and docs/DESIGN.md. Phase 1 is already scaffolded in apps/mobile.
1. cd apps/mobile, npm install, run npm run typecheck and npm test, then start the app on the iOS simulator (and Android emulator if available).
2. Walk through every route in DESIGN.md §3. For each screen run /check-screen <Screen> and fix differences (tokens/components first).
3. Fix anything that breaks on device (safe areas, keyboard overlap on forms, fonts, map, sheets).
4. Do not add backend code. Commit as "phase-1: device polish" when the checklist below passes.
Plan first.
```

Acceptance
- [ ] `npm run typecheck` and `npm test` pass; app runs on iOS simulator + Android emulator; every screen reachable by tapping.
- [ ] `/check-screen` passed for every screen (no differences left except status bar / safe areas). Final side-by-side screenshots kept in `.screenshots/` for Main, MatchDetail, Checkout, CreateMatch, OrganizerManage.
- [ ] No color/font literals outside tokens.ts (`grep -rnE "#[0-9A-Fa-f]{6}" apps/mobile/src --include=*.tsx` returns nothing).
- [ ] Forms stay usable with the keyboard open (phone, OTP, profile, booking name, report).

---

## Phase 2 — Database + phone auth + onboarding (day 3–5)

```text
Read CLAUDE.md, docs/SPEC.md §3, §5, §6, §8 and supabase/migrations/0001_init.sql.
1. Initialise Supabase locally (supabase init), keep 0001_init.sql as the first migration, run supabase db reset, fix anything that fails. Add supabase/seed.sql with 4 Malatya test pitches (2 partner) and 12 test users.
2. Write pgTAP tests in supabase/tests for: RLS (a user cannot read another user's payments; cannot insert into matches/participants/payments directly), public_profiles hides last names and phone.
3. Wire the app to Supabase (src/lib/supabase.ts using EXPO_PUBLIC_SUPABASE_URL / EXPO_PUBLIC_SUPABASE_ANON_KEY, session in expo-secure-store).
4. Implement the auth flow: PhoneEntry → OtpVerify (Supabase phone OTP) → ProfileSetup (writes profiles row incl. kvkk_accepted_at, marketing_consent) → Permissions → tabs. Returning users skip onboarding. Photo upload to Storage bucket "avatars" (public read, owner write).
5. Implement account deletion (Settings) via an RPC that anonymises the profile and signs out.
6. Enforce OTP lockout/rate limits as in SPEC §3 and §9.3 (use Supabase auth rate limits + an otp_attempts check where needed).
Plan first.
```

Acceptance
- [ ] `supabase db reset` and `supabase test db` pass.
- [ ] New user completes sign-up on a real phone with a real SMS; re-open app → lands on Explore.
- [ ] Profile shows "Mert K." style name to others.

---

## Phase 3 — Pitches, create match, explore (week 2)

```text
Read docs/SPEC.md §4, §5.1, §5.2 and the screens (design/screens/*.png) CreateMatch, PitchPicker, MatchPublished, Main, MapView, Filters, MatchDetail.
1. PitchPicker: list approved pitches (+ my pending ones) sorted by distance (expo-location; fall back to city centre). "Saha ekle" form creates a pending pitch.
2. CreateMatch: form with zod validation; call RPC create_match (implement it in a new migration per SPEC §5.2: trust limits, risk hold, seat price rounding up to 5 ₺, default min_players, join_deadline options, organizer auto-joined as reserved with no fee). Then MatchPublished with share link sahada.app/m/{code} and deep link sahada://m/{code} (configure Expo Linking scheme "sahada").
3. Explore list: RPC list_matches(lat, lng, filters) returning open/booking/confirmed future matches with counts, distance, seats left, my status; exclude blocked users' matches; women_only matches only for female profiles. MatchCard per DESIGN.md.
4. MapView with react-native-maps: pins with "reserved/capacity", selected pin shows compact card.
5. Filters sheet (when, format, distance, level, women-only, near threshold, partner pitches) applied server-side.
6. MatchDetail: live data, player grid with empty slots, organizer badge, threshold marker, deadline countdown. Subscribe to realtime changes on participants for that match.
Add pgTAP tests for create_match (limits, validation) and list_matches (filters, blocks, women-only).
Plan first.
```

Acceptance
- [ ] Create a match on phone A; it appears on phone B's list and map within seconds.
- [ ] A "new" user cannot create a 2nd open match (friendly error message from tr.ts).
- [ ] Share link opens the match in the app.

---

## Phase 4 — Reservations + iyzico payments + refunds (week 3, first half)

**Deferred.** iyzico needs a registered company (şahıs şirketi minimum) plus merchant approval
before sandbox integration is even possible — that's on you, not code. Apple/Google in-app
purchase was considered as a workaround and ruled out: both explicitly require external payment,
not IAP, for real-world services like this (same bucket as gym memberships/event bookings) — using
IAP would be a guideline violation, not a shortcut. `reserve_seat` was reworked (`0006_free_reserve.sql`)
so seat reservations are free for now, with every real guard (capacity, deadline, women-only,
blocks, trust) unchanged. `payments`, `cancel_seat`, `preview_cancel`, `mark_payment_succeeded`
are untouched and still match this phase's sketch — resuming here is swapping `reserve_seat` back
and building the Edge Functions below, not a rebuild. Resume once the şahıs şirketi + iyzico
merchant account exist.

```text
Read docs/SPEC.md §6 carefully and the screens (design/screens/*.png) Checkout, PaymentCard, Payment3DS, PaymentSuccess, PaymentFailed, CancelSeat. Read the current iyzico documentation (docs.iyzico.com) for Checkout Form initialize, retrieve (by token), cancel and refund before writing code — do not rely on memory.
1. RPC reserve_seat(match_id) per SPEC §6.2 step 1 (already sketched in 0001_init.sql — complete and test it). Also preview_cancel(participant_id) and cancel_seat(participant_id) per §6.3.
2. Edge Function payments-init: auth user must own the payment; build iyzico Checkout Form request (amount from DB, conversationId = payment id, callbackUrl = payments-callback URL); store token; return payment page URL.
3. Edge Function payments-callback: receives token, retrieves result from iyzico, verifies status/amount/conversationId, idempotent update in one transaction (payment succeeded, participant reserved, run_lifecycle_for_match), then 302 to sahada://payment/success?payment=… or /failed.
4. App: Checkout (legal checkbox required) → payment screen = WebView with the hosted page; intercept sahada:// redirects to navigate to PaymentSuccess/PaymentFailed. PaymentFailed "Tekrar dene" re-inits payment for the same held seat.
5. Edge Function payments-refund-worker (cron every 2 min): processes refund_requested payments (cancel if same day, else refund — confirm in iyzico docs), retries with backoff, marks refund_failed after 5 tries.
6. PaymentHistory screen from payments table.
7. Tests: Deno tests for callback verification (amount mismatch, wrong conversationId, duplicate callback, callback after hold expired with match full → refund). pgTAP for reserve_seat (full match, deadline passed, women-only, blocked, double reserve, 3 held seats limit).
Use iyzico SANDBOX keys only. Plan first.
```

Acceptance
- [ ] Sandbox card payment succeeds end-to-end on a real phone, including 3D Secure; seat shows as reserved for both users.
- [ ] Killing the app during payment → callback still reserves the seat; reopening shows success.
- [ ] Cancel ≥24 h → refund row processed in sandbox; cancel <24 h → no refund, reliability counter updated.

---

## Phase 5 — Lifecycle engine + notifications (week 3, second half)

Part A done (`phase-5a` commit): items 1, 2, 3, 5, 6 below. Payments are deferred app-wide (see
Phase 4 note), so "refunded" in the original acceptance criteria no longer applies — matches just
cancel for now.

```text
Read docs/SPEC.md §5.3, §5.4, §10 and screens (design/screens/*.png) BookingWindow, Notifications, MyMatches.
1. Complete run_lifecycle() and run_lifecycle_for_match(match_id) per the state machine table in SPEC §5.3 (sketch exists in 0001_init.sql). Schedule run_lifecycle every 5 minutes with pg_cron (migration 0002). DONE.
2. confirm_booking(match_id, booked_name) and organizer_cancel_match(match_id, reason) RPCs. DONE.
3. BookingWindow screen with countdown to booking_deadline, tel: link to pitch phone, confirm form. DONE.
4. Push notifications: register Expo push tokens in devices table; notifications table + Edge Function notify that sends via Expo push API; enqueue notifications from the lifecycle functions for every trigger in SPEC §10. Notifications screen with read state. Deep links from pushes open the right screen. DONE in code (0036, 2026-10-02): Expo push tokens on the devices row (`set_push_token`), sent from Postgres by pg_net on every notifications insert (no Edge Function needed), prefs on the profile, 1 h before / check-in open (cron) and 1 seat left (trigger). Real delivery needs the Apple Developer Program + EAS push key — see Open to-dos.
5. MyMatches with Yaklaşan/Geçmiş and status chips. DONE.
6. pgTAP tests covering EVERY row of the state machine table, using a fake clock (pass now() as a parameter to the lifecycle functions for testability). DONE — supabase/tests/lifecycle_test.sql, one assertion per row.
Plan first.
```

Acceptance
- [x] Every state machine transition has a passing test.
- [ ] Real run: threshold reached on a non-partner pitch → organizer gets push → confirm → all get "Maç onaylandı". (blocked on TODO #4 above)
- [ ] ~~Match that doesn't fill by deadline is cancelled and all fees are refunded in sandbox.~~ No longer applicable — reservations are free for now (see Phase 4 note).

---

## Phase 6 — Match day, ratings, crews (week 4, first half)

Part A done (`phase-6a` commit): items 1 (GPS path), 2, 4, 5, 6 below. "Remove player (refund)" no
longer applies (payments deferred, see Phase 4 note). Crew-from-match doesn't pre-fill CreateMatch
— no structured pitch/format link exists on a crew to prefill *from*.

```text
Read docs/SPEC.md §7 and screens (design/screens/*.png) CheckIn, OrganizerManage, RateMatch, Crews, Profile.
1. get_checkin_code(match_id) (organizer only, HMAC rotating every 60 s — sketch in 0001_init.sql) and check_in(match_id, code, lat, lng) accepting code OR GPS within 300 m, only inside the check-in window. DONE (both RPCs already existed in 0001_init.sql; this phase wired and tested them for the first time).
2. OrganizerManage: QR (react-native-qrcode-svg) refreshing every 60 s, cash tracker via set_cash_collected, player rows with status, remove player (refund), report. DONE except "remove player" (payments deferred — see above).
3. CheckIn screen: expo-camera barcode scanning + "Konumla gir". DONE — camera scan (expo-camera, QR only), GPS, and a manual "Kodu elle gir" fallback; OrganizerManage also shows the code as text. e2e: `checkin_code.yaml`, `checkin_gps.yaml` (simulators have no camera, so the scan itself still needs the two-phone check below).
4. RateMatch: submit_ratings(match_id, ratings jsonb) with Geldi/Gelmedi flags; only checked-in raters and ratees; 48 h window. DONE.
5. Reliability + fair-play averages recomputed after played matches (SPEC §7.5, rating-ring exclusion from §9.2). Profile screen live. DONE — rating-ring exclusion from §9.2 is Phase 7 (risk scoring) scope, not done here.
6. "Haftaya aynı saat?" → repeat_match(match_id) with 24 h priority window; crews: create_crew_from_match, crew list, "Bu ekiple maç kur" pre-fills CreateMatch. DONE except the CreateMatch pre-fill (see note above).
Tests for check_in (bad code, old code, far GPS, outside window), ratings rules, repeat priority window. DONE — supabase/tests/checkin_ratings_test.sql, 17 assertions.
Plan first.
```

Acceptance
- [ ] Two real phones at a real pitch: the player is checked in by location when opening the app inside the window, the organizer sees "Geldi"; the organizer's own "Geldi?" mark works too. (QR check-in was removed in 10j; both paths are covered by e2e on the simulator.)
- [x] After a played match, ratings appear on Profile after 3 raters.

---

## Phase 7 — Trust & safety (week 4, second half)

```text
Read docs/SPEC.md §8 and §9 and screens (design/screens/*.png) ReportUser, Settings.
1. Log events from all RPCs/Edge Functions listed in SPEC §9.1 (server-side only).
2. compute_risk(user_id) implementing the §9.2 table; call it after relevant events and nightly. Apply hold/ban thresholds from app_config. Banned users' future matches get cancelled and refunded.
3. Trust level recomputation (§8) nightly + after played matches; badges in UI.
4. Device fingerprint: store a hashed install id (expo-application/expo-secure-store) per sign-in in devices; link accounts sharing a device.
5. report_user + blocks RPCs; ReportUser sheet; blocked users filtered from lists and joins.
6. SQL view admin_review_queue (users on hold, open reports, disputed matches, refund_failed payments) for use in Supabase Studio. No admin app in v1.
7. Rate limits from §9.3 enforced in RPCs.
Tests for each risk rule and for block effects.
Plan first.
```

Status (2026-10-02, `0030_trust_safety.sql`): DONE — events (signup, no_show, otp_fail, device_seen;
check-in rejections now persist), `compute_risk` with hold/ban, `recompute_trust` (nightly + on played),
device hashes (`register_device`, keychain install id), rating-ring exclusion, report limit, in-app
review (Yönetim → Bildirim/Hesap, chat-message reports). Deferred with Phase 4: payment rules
(card testing, distinct cards, payment attempts/hour, `payment_init`).
Tests: `supabase/tests/trust_safety_test.sql` (27), e2e `trust_admin.yaml`.

Acceptance
- [ ] Simulated card-testing (5 failed payments in an hour) blocks payments for that user. (Phase 4)
- [x] Reporting + blocking hides matches both ways.

---

## Phase 8 — Polish, legal, release (week 5)

```text
Read CLAUDE.md and docs/SPEC.md §3, §6.4. Prepare for release:
1. Legal screens rendering the final KVKK/terms/distance-contract texts (markdown in app), consent timestamps and versions stored.
2. Empty states, loading skeletons, offline banner, error messages from tr.ts on every screen.
3. Sentry (errors) and optional PostHog EU (events: signup, create_match, reserve, pay_success, checkin, rate).
4. App icon + splash from docs/DESIGN.md §4; app.json config (bundle ids, permissions strings in Turkish, deep links, universal links for the share domain).
5. EAS build profiles (development, preview, production); internal distribution builds for the pilot group; then store submissions (App Store privacy nutrition labels; Google Play data safety form).
6. Switch iyzico to live keys only after the merchant account is approved; keep sandbox for preview builds.
7. Accessibility pass (labels, 44pt targets, dynamic type doesn't break layouts).
Plan first.
```

Acceptance / launch checklist
- [ ] Pilot: 2–3 partner pitches, first 10 matches hosted by you.
- [ ] Launch cities (decided 2026-10-20): **Malatya and Samsun** together, about **10,000 TL**: Instagram ads first, then posts on big local Instagram pages.
- [x] Metrics dashboard (SQL or PostHog): confirmation rate, 14-day repeat rate, no-show rate, refunds, organizer booking timeouts. (Yönetim → Metrik, `admin_metrics` 0038; refunds come with Phase 4.)
- [ ] Kill/continue review after 6 weeks (targets: >60 % confirmation, >40 % repeat, <10 % no-show).

---

## Phase 9 — All halı sahas in Türkiye: import, ratings, phones, owners

Decisions (2026-10-01): OSM/ODbL is fine (credit "© OpenStreetMap", our imported copy stays open).
Imported pitches are selectable immediately, labelled "doğrulanmamış". Submissions and owner
claims are reviewed by hand in a small admin view. Google Places is allowed for **live** phone and
rating only (its terms forbid storing anything but `place_id`); needs a Google Cloud billing key
in Edge Function env and a monthly budget cap.

Coverage check (2026-10-01, Malatya): OSM has 39 football pitches in the province but only 2
named and 0 with a phone (Ankara: 743 / 56 named / 1 phone) — mostly unnamed school and park
pitches. **Overture Maps Places** (CDLA-Permissive-2.0, storable) has ~29 football venues around
Malatya, most named "… Halı Saha", 13 with a phone (e.g. VIP Arena Kapalı İkiz Halı Sahaları,
Final Halı Saha). So:

Sources: **Overture Places = primary** (name, phone, address; filter on taxonomy soccer_field /
stadium_arena / sport facility or a "halı saha" name, drop carpet shops/cleaners, keep a
confidence score) · OSM (extra pitches + geometry, dedupe against Overture) · players ("Saha
ekle", pitch rating after each match, wrong-info reports) · organizers (confirm/correct the phone
in the booking step) · owners (claim, verified details) · Google live lookup (rating + phone on
pitch detail only). Foursquare OS Places (Apache-2.0) as a later cross-check.
Rejected: scraping booking sites or Google Maps. **Changed 2026-10-20:** Google Maps scraped once
(gosom/google-maps-scraper, one query per district with pitches): 904 matched pitches got Google's
pin/phone/rating, 1409 new Google pitches added as `unverified` (0057 + a generated data file, kept
outside the repo). The app shows Google's rating until our players rate a pitch (0058).

Tasks
A. **Schema.** `pitches`: `source` (overture|osm|user|owner), `source_ref` (Overture/OSM id, unique per source), `source_confidence`,
   `address`, `verified_at`, status `unverified` (selectable), `phone_source`, `phone_verified_at`,
   `google_place_id`, `rating_avg`, `rating_count`, `field_labels text[]` (default "Saha 1…N" from
   `pitch_count`), trigram index on name. New `pitch_ratings` (match, rater, pitch, overall 1–5 +
   surface, changing rooms, info accurate; unique per rater per match; aggregate kept by trigger).
   New `pitch_owners` (user, pitch, status pending|verified|rejected). `matches.field_label`.
B. **Import script** `scripts/import-pitches` (service key, never in the app): Overture Places
   (DuckDB over the public release parquet, bbox per province, then point-in-province) plus an
   Overpass query per province (81) for football pitches; drop `access=private`, school grounds, and unnamed pitches
   unless artificial turf; map province to `CITIES`, district/address from tags; phone tags to
   +90 E.164; dedupe (< 150 m and similar name); upsert on (`source`,`source_ref`). `--dry-run`
   prints counts per province. Optional: one-off Google match to store `google_place_id`.
C. **App at scale.** `search_pitches(city, lat, lng, q, limit)` RPC replaces `select('*')` in the
   pitch picker; map pin clustering; OSM credit; "doğrulanmamış" badge; rating + call button on
   pitch screens (Google live rating/phone with attribution when we have none); RateMatch also
   rates the pitch; booking step lets the organizer correct the phone (owner or 2 matching
   corrections verify it); "Bu saha kapandı / bilgi yanlış" report.
D. **Growth + review.** Admin view (approve/merge/reject submissions, reports, owner claims);
   owner claim "Bu saha benim" (verified by SMS code to the listed number or manual review);
   verified owners edit phone, field count/labels, indoor/outdoor, address; monthly OSM re-import.
E. **Coverage.** Per-province table: imported / verified / with phone / rated / matches created.
F. **Owner-created matches** (needs D). Create screen unchanged except: when the selected pitch is
   one the user verifiably owns, a "Saha sahibi olarak kur" checkbox appears; checked, it asks
   which field — the pitch's `field_labels` (Saha 1/2/3, A/B/C, or names the owner set) — and the
   creator does **not** take a seat (all capacity is for players; note "Saha sahibi olarak maça
   dahil olmazsın"). Server decides: `create_match`/`repeat_match` take `p_as_owner`,
   `p_field_label`; refused unless `pitch_owners` is verified. Owner matches skip the booking
   window (auto-confirm at threshold, like partner pitches). Owner still manages: QR code, cash,
   roster, cancel (cancellation strikes apply); not rated as a player, no check-in, no crew.
   Limits for owner matches: one open match per field per overlapping time slot (instead of
   "no two overlapping matches"); open-match cap = 10 × field count.

Acceptance
- [ ] Dry run for Malatya, then all 81 provinces, reviewed before writing.
- [ ] Re-running the import updates rows, never duplicates.
- [ ] Pitch picker search stays fast with 10k+ pitches (RPC, not client filtering).
- [ ] Pitch rating after a played match updates the average; phone correction by owner verifies.
- [ ] Owner flow e2e: claim → verify (admin) → create on "Saha 2" → owner not in roster → players
      fill to threshold → confirmed without booking step → owner checks players in.
- [ ] pgTAP: owner-only create path, per-field overlap, non-owner can't use `p_as_owner`.

---

## Built outside the phases (2026-10-01/02)
- Change match date/time from OrganizerManage (`reschedule_match`, 0023); players already in may leave free until the new join deadline.
- Create flow starts on a pitch map with my location; picked pitch pre-fills format and price (0022).
- Floating liquid-glass tab bar; Favoriler tab (club, favorite pitches/crews, ≤ 1 notification per hour; 0026).
- Match group chat for seat holders + organizer, live (0026/0027).
- "Saha ekle" needed the pitch phone verified by SMS (0024/0025/0029; dropped in 0034/0035); Sahalarım moved to Profil.
- Yönetim: call buttons for claimants, pitch phones and adders; sign-in OTP gate hardened (0028).
- FIFA-style player card on Profil from the signup level + teammates' optional skill ratings; multiple positions; KVKK box pre-ticked; OTP resend after 180 s, no voice call; organizers cancel upcoming matches before deleting the account (0033).

## Phase 10 — Backlog from UserTodoList.txt (proposed 2026-10-14; 10a approved 2026-10-15, built 2026-10-17)

Order: app quick wins first, then items that need a decision, research alongside, paid features once the company and iyzico exist.

### 10a — App quick wins (no open decisions)
- [x] **Calendar date picker** (Maç kur step 2): a month grid to pick the day, then the existing time chips. Our own component, no new library; past days and days beyond the booking window disabled. (`Calendar`, 30 days ahead; the manage screen's "change time" still uses day chips.)
- [x] **Substitutes**: after 5v5 / 6v6 / 7v7, "Yedek oyuncu" yes/no and how many (1–3). Migration for bench seats; join, roster and RPCs count them apart from the confirmation threshold; the lobby shows a bench row. pgTAP + e2e. (0046: bench opens once the field is full, same seat price in cash, first bench player moves up when a field seat frees; SPEC §5.1.)
- [x] **Invite friends to a match**: a "Davet et" button beside sharing, opening WhatsApp (prefilled Turkish message + match link), SMS, copy link and the system share sheet. Sent from the user's own phone: no SMS cost, no İYS. Picking phone contacts (expo-contacts, a permission prompt) only if this proves clumsy.
- [x] **Club colours instead of crests**: the favourite-club picker shows each club as a two-colour shield with its initials. Real crests are trademarks; use them only with the clubs' permission.
- [x] **Live view link per pitch** (varsistemi.com): a live-stream link on the pitch, shown as "Canlı izle" on pitch details; admins and owners set it (on pitch details; 0045). Replays per match need a partnership or API from varsistemi.

### 10b — Decided 2026-10-17
- [x] **Legend avatars**: real players' faces and names (Ronaldo, Messi) and FIFA/eFootball looks need licences. Proposal: an original illustrated set of iconic moves (rövaşata, panenka, rabona, kafa golü, kaleci uçuşu) with no real people. **Decided:** AI-generated in one consistent style, then cleaned up; no real people, no FIFA/eFootball look. Built 2026-10-17: 8 avatars (Figma AI drafts, cropped to 512 px WebP in `assets/avatars/`), picker in profile edit, shown on every card (0047). 2026-10-18: 10 more in the same style (0050): moves fans link to Ronaldo, Messi, Neymar, Bale, Zidane and others, still faceless, no names or numbers.
- [x] **"Oyunda"**: PlayStation / Xbox / Steam / EA FC usernames on the profile to find people to play online with. First decided for after launch; built 2026-10-17 as 10f.
- [x] **Prize-money tournaments with partner pitches**: skill tournaments need no lottery permit, but entry fees, prize money, tax and who holds the money need the company and a finance plan. **Decided:** start with non-cash prizes (jerseys, free pitch hours from partner pitches), no entry fees; cash prizes wait for the company and a finance plan. Built 2026-10-17 as Sahada Kupası v1 (0047, SPEC §7.8): admin creates, crew owners register, admin records the result; brackets and scores later.

### 10c — Research and marketing (no app changes)
First pass 2026-10-17 in the "10c research" tab of the [launch marketing plan](https://claude.ai/artifact/Hcth8UMkbFKYLhijW9KbNY). Altıpas reviews and social numbers added via Apify. Malatya student, city and halı saha pages listed 2026-10-17. Still open: omugiller's ad price.
- [ ] **Altıpas teardown**: product, store listing, reviews, social accounts and growth, and the weaknesses to attack. Apify needs the user's Apify account and API token (added by the user, never in chat).
- [ ] **University page campaigns**: student pages such as omugiller (OMÜ, Samsun) and İnönü University's in Malatya; a plan per university; consider Samsun for wave 2.
- [ ] **Keeping users active**: football is weekly, so aim for a weekly habit (tonight's matches, card progress, a city leaderboard, MVP, crew chat) rather than a daily one; decide "Oyunda" with it.
- [ ] **UGC and AI video ads**: compare real creator UGC with AI video tools such as Higgsfield. The August 2026 advertising rules also cover AI-generated ads; check the labelling rule before running any.

### 10e — Weekly habit (approved and built 2026-10-17)
- [x] Monday "this week" push, "card moved" push, monthly "Şehrin enleri" leaderboard (migration 0048, SPEC §7.9).
- [x] Marketing: Altıpas's weak spots turned into the "Neden Sahada" table, two campaigns and copy in the launch marketing plan.

### 10f — Oyunda (approved and built 2026-10-17)
- [x] Games and account names on the profile, visible to every signed-in user, copy per name (migration 0049, SPEC §7.10). Skipped: a "who plays EA FC in my city" list, until people fill this in.

### 10h — Pitch details like Altıpas (approved and built 2026-10-18)
- [x] Pitch photos (owners/admins, max 5), "Tesis özellikleri", CANLI badge (pitch picker, match page, pitch page), "Kameralı sahalar" on Keşfet, WhatsApp button, the pitch's open matches + "Bu sahada maç kur" (migration 0051, SPEC §4).
- [x] Camera links + kamera facility on hosted (2026-10-18): Malatya's 6 varsistemi camera pitches (Lider and Malatya Spor added as new, unverified pitches), plus 54 more across Türkiye matched from varsistemi's 226 camera pitches (same il + ilçe, near-identical name, one candidate each side, checked by hand); 60 pitches with a link in total.
- [ ] 26 near-matches left for an admin to set by hand (duplicate pitches in our data, place-name-only names, district mismatches); list kept outside the repo.
- Research (Sup, 2026-10-18): Altıpas's "Canlı izle" just opens the pitch's varsistemi.com page; its "Bu sahada maç kur" promises goal clips and a summary video, which needs a varsistemi deal. Altıpas also sells camera installs to owners ("Sahanda kamera yok mu?").
- [ ] Business: ask varsistemi about an API or partnership for per-match goal clips.

### 10i — Sign-up and location (asked and built 2026-10-19)
- [x] **"Halı saha işletmecisiyim" at sign-up** (built 2026-10-19, 0054; e2e `owner_signup.yaml`) (free; the paid owner features stay in 10d): a yes/no on profile setup. Yes → pick the pitch(es) they run from the catalogue (`claim_pitch`, admin verifies as today) or add a new one, then at least one field (Saha 1, A, …; `field_labels`), with "+ saha ekle" for more. More pitches later from Sahalarım.
- [x] **Default city İstanbul** on sign-up (built 2026-10-19) (now Malatya). GPS still prefills the city when allowed; the no-permission fallback position (`MALATYA_CENTER` in `lib/location.ts`) moves to İstanbul too.
- [x] **Matches around my live location** (built 2026-10-19, 0055: 25 km) on Keşfet and in Maç kur's pitch picker. Today `list_matches` only shows the profile city, sorted by a one-time position read. Show what is near where I am now (a radius, e.g. 15 km, across city lines) and refresh the position when the tab opens; fall back to the profile city when location is off.
- [x] **Tap outside closes the keyboard** (built 2026-10-19: one root responder in `_layout`, map taps, drag-to-dismiss in `Screen` and chat) on every screen with an input (search bars, forms, chat), and scrolling a list closes it too.

### 10j — Simpler match day + organizer control (asked and built 2026-10-20)
- [x] **No QR code**: check-in by location, done by the app itself when opened at the pitch inside the window (300 m), or by the organizer's "Geldi" (0056, SPEC §7.1). Pushes 1 h and 10 min before; reminders every minute.
- [x] **Organizer takes a player out** before kick-off ("Maçtan çıkar"); the roster shows each player's show-up rate and fair play, "Dikkat" under 70% / 3.0; removed players can't rejoin that match (SPEC §7.1a).
- [x] Dropped the unused `expo-camera` and `react-native-qrcode-svg` (2026-10-20), and with them the camera permission (iOS text, Android CAMERA blocked); photos come from the gallery only.

### 10k — Map, pitch cards, theme toggles (asked and built 2026-10-20, 0059)
- [x] **Keşfet map shows all of Türkiye**: every pitch (catalogue) and every open match, not only near me. Pitches load for the visible area; zoomed out they group into count bubbles (tap to zoom in).
- [x] **Map/list toggle bottom-right** on Keşfet (list and map), in the app's angled gold style; replaces the header map button and the top Liste/Harita switch.
- [x] **Tap a pitch on the map → pitch card**: rating, phone (call), Google Maps / Apple Maps, "Burada maç kur", details. The same card in Maç kur's pitch map (with "Seç").
- [x] **Other toggles match the theme**: the on/off `Switch` gets the angled look instead of the round iOS-style pill.
- [x] **"Kartını ayarla" off Kartım**: the card is set once at sign-up; after that only teammates' ratings move it.
- [x] **"Şehrin enleri" on Keşfet**, shown or hidden by `app_config.explore_leaderboard` (true/false) in Supabase.

### 10l — Owner side: İşletme modu (approved 2026-10-21, built 2026-10-21, 0060–0064; hosted after "go")
Plan: `founder/pitch-partner-plan.md`. Both sides: owners post empty hours; players book a partner pitch's posted hour in Maç kur like a hotel room (the pitch confirms automatically) and fill it; at other pitches the creator calls, as today. Founding partners free for 12 months, then 1,000 TL/month (needs the company).
- [x] **İşletme modu** (one app, two modes): verified owners switch in Kartım; own tabs Bugün / Boş saatler / Rapor / Profil; opens in the last mode; owner pushes open owner mode. Bugün: this week per field, Sahada players per match, owner "Geldi" counts as check-in.
- [x] **Several owners per pitch**: the admin approves the first claim (Sahip); later claims go to the Sahip (Onayla/Reddet; 7 days unanswered → admin). Yönetici runs hours and matches; only the Sahip or admin approves and removes. All owners get the pitch's pushes.
- [x] **Mode decides the seat**: created in owner mode = owner-hosted, no seat; created in player mode = normal match, he plays. Replaces the "İşletmeci olarak" checkbox in Maç kur.
- [x] **Boş saat aç**: field + day + hours → `pitch_slots` (bulk RPC; no overlap with matches or other hours on the field).
- [x] **Book an empty hour** in Maç kur at a partner pitch: "Boş saatler · anında onay" chips, no call checkbox; the match takes the hour, the owner gets a push; must fill by 12 h before kick-off or it cancels and the hour is free again; "Kadro bende" lets a reliable organizer (2+ played, 80%+ show-up) take the whole hour at once.
- [x] **Stricter leaving (all matches)**: free within 30 min of joining if kick-off > 6 h; leaving after the fill deadline counts as a no-show; forgiven if the seat is refilled; 2 in 30 days = 7-day pause. Owner cancel reasons, booking limits (2 upcoming hours, 1 for new accounts), owner sees the organizer's phone (KVKK line). Edge cases: `founder/pitch-partner-plan.md`.
- [x] **Monthly report**: matches, players, hours filled at my pitch.
- [x] **Partner**: badge, gold pin, first in the district's pitch list; admin toggles `is_partner`.
- [x] **AI import**: photo, Excel/CSV, text or voice ("Sesle söyle": on-device speech recognition fills the text box) → empty hours via an Edge Function on the Claude API; nothing saved until the owner confirms; image never stored (KVKK transfer abroad: lawyer).
- Later: a voice assistant that talks back (when 5 owners use the import weekly); commission per match (when the pitch fee is paid in the app).
- Built differently from the first sketch: booked hours can't be moved yet (cancel and rebook); "Rapor" is one month at a time; voice = the phone keyboard's microphone in the import box.

### 10m — City first, role choice, pitch admins before approval (approved 2026-10-27, built 2026-10-27, 0065–0066 on hosted 2026-10-27, follow-ups 0067–0068 on hosted 2026-10-28)
Design: canvas https://claude.ai/artifact/FuV52iG2zxLYMGCDuNwnGn (copied to `design/fifa/City`, `CityPick`, `Role`, `OwnerSignup`, `OwnerToday`, `OwnerHours`, `OwnerCreate`, `OwnerProfile`).
- [x] **Sign-up order**: OTP → city (location, or the province list) → role (*Oyuncuyum* / *Saha yöneticisiyim*). Players go on to profile, card, permissions.
- [x] **Pitch admins skip the player card**: name only (`is_player = false`), pick the facility and fields, claim, notifications, then owner mode. "Oynamaya geç!" on Tesis adds the player profile later.
- [x] **Work before approval**: a pending claimant posts hours (`pending`) and opens matches (`draft`), seen only by them; approval by the admin (no Sahip) or the Sahip publishes them, rejection removes them. Push "Hazırladıkların yayında".
- [x] **Any owner posts hours**: the Partner check on posting and booking is gone; Partner is the badge, pin and list order.
- [x] **Owner tabs**: centre "+" opens Maç aç (field, day, hour, format, price); Bugün has the pending banner and three counters; Tesis shows the claim status.
- [x] **Follow-ups (0067, designs `OwnerTodayLive`, `OwnerSettings`, `OwnerDraft`, `OwnerRejected`, `AdminClaim`)**: bell and settings in the owner header; Ayarlar for admins without a card (log out, delete account; one reminders switch, which now also covers the owner's daily and Monday pushes); "Maçı sil" on a draft (`delete_draft`); a "Talebin onaylanmadı" screen; the review card in Yönetim and Tesis shows what approval publishes (`claim_prepared`); the schedule import no longer needs Partner; the Partner chip no longer says "Otomatik rezervasyon"; the rejection push opens owner mode; "Çıkış yap" on Tesis.
- Later: the Monday "open your hours" push (0063) still goes to Partner pitches only; widen it when non-partner owners start posting.
- [x] **Leftovers (0068)**: the owner match screen shows the pitch fee and the per-seat price; the publish push names only what was prepared (no "0 boş saat"); the Monday "open your hours" push goes to every verified pitch, not only Partner ones.

### 10n — Owners open matches, made with AI (approved 2026-10-28, built 2026-10-28, 0069 and owner-import on hosted 2026-10-28)
Design: canvas https://claude.ai/artifact/EJzxqwV3HFVSCtALh9sS4q (copied to `design/fifa/OwnerMatches`, `OwnerAi`, `OwnerAiListening`, `OwnerAiResult`, `OwnerAiEdit`, `OwnerProfile`, `ProfileOwnerSwitch`).
- [x] **No posted hours**: owners open matches only; Boş saatler (owner tab, player Maç kur section, Kadro bende) is gone from the app. `pitch_slots` and its functions stay for old rows.
- [x] **Owner tabs**: Maçlar (day picker with counts, the week's matches / players / pitch revenue, which open Rapor) · centre AI ile maç kur · Tesis.
- [x] **AI ile maç kur**: voice (recorded audio goes to an audio model), photo, Excel/CSV or text → suggested matches; clashes and too-soon hours come unticked; tap one to fix it or say/type a correction (the whole list goes back to the AI); "Elle kur" opens the old form. `owner-import` returns matches and `heard`; voice needs OpenRouter (Claude takes no audio). Since 2026-10-31 every kind goes to a paid Gemini Flash-Lite first through OpenRouter (free models were slow and misheard voice; OpenRouter needs credits for audio), free models as fallback.
- [x] **Mode switch cards** like the sign-up choice: "Saha yöneticisi moduna geç" in Kartım (pending claims too), "Oyuncu moduna geç" / "Oynamaya geç!" on Tesis.
- [x] **Monday push (0069)**: goes to verified pitches with no match in the next 7 days and asks for matches.
- [x] **Gap pass (0070, 2026-10-29, on hosted 2026-10-29)**: an old free posted hour no longer blocks an owner's match (free future hours deleted, `slot_posted` check gone); any owner of the pitch (Sahip or Yönetici) can cancel a match the pitch hosts on the owner match screen (`organizer_cancel_match`); the hosting owner gets a push when their match confirms or doesn't fill; a pitch's own match shows the pitch as host (no player link); the AI screen names the pitch; the "open your matches" and "hour free" pushes no longer open the removed Boş saatler screen.
- [x] **Keyboard**: a focused field in the bottom half of the screen scrolls up to a third of the way down on iOS too (the sticky bar riding on the keyboard used to cover it); sheets move up just enough to keep the focused field and their action bar above the keyboard (`Sheet`, `Input`), and a list in a sheet (city search) ends above the keyboard.
- [x] **Maçlar: add on a day**: the picked day shows "Maç kur" when it has no matches and "Maç ekle" under its list otherwise; both open Elle kur on that day.
- [x] **Maçlarım, nothing coming up**: "Yaklaşan maçın yok. Neden bir tane kurmuyorsun?", the 3 nearest pitches (tap one to start a match there) and "Maç kur".
- [x] **Second gap pass (0071, 2026-10-29; on hosted 2026-11-01)**: screens refetch on return to the app and on a push tap; Maçlarım updates after join/leave/create/repeat; the cache is cleared on sign-out; an unfinished sign-up resumes at the city step; a share link opened signed out opens after sign-in; "Maça katıl" / "Yerinden vazgeç" / "Tekrar kur" / "Puanla" only show when the server allows them (join deadline, full, removed, organizer, 48 h rating window); Geçmiş opens the match; no distances measured from the İstanbul fallback; real payment history; pitch-admin accounts can't join or create player matches (`player_required`); repeat matches stay hidden from others during their 24 h priority window; owner match limit counts only upcoming matches and the claim's fields; Sahada-team rejections are pushed; the default price is the last match's; owner pushes open their pitch; a co-owner's cancel tells the match's owner.
- [x] **UX pass (2026-11-01)**: a specific Turkish message for every server error; loading, error-with-retry and empty states with a next step on every screen; confirmations before destructive admin/owner actions; success toasts (leave, cancel, rate); a pitch admin's "Saha ekle" adds and claims in one transaction (`add_owned_pitch`, 0071); "Numarayı değiştir" on the city step; back with nothing underneath goes to the current mode's home; the lockout message shows the real minutes; the unused Phase 4 payment screens are gone. owner-import runs on Gemini through OpenRouter (free models as fallback).
- [x] **Follow-ups (0072, on hosted 2026-11-01)**: renaming a field in Tesis bilgileri moves its upcoming matches and booked hours to the new name; a field with upcoming matches can't be removed (`field_in_use`); the optional cancel reason is kept (`log_cancel_reason`); "Bu ekiple maç kur" tells the crew's other members once the match is open (`invite_crew`, push type `crew_match`); pitch admins edit their name and city; the AI edit sheet offers the 7 days its clash check covers; sign-in codes are checked by the `verify-otp` edge function, which owns the lockout (clients can no longer report failures, so nobody can lock someone else's number).
- [x] **Launch must-haves (0073, 2026-11-02)**: "Bizi nereden duydun?" on the last sign-up step (İzinler, optional chips; `profiles.heard_from`), counted per answer in Yönetim → Metrik (`admin_metrics.sources`); "Kartını paylaş" on Kartım opens a 9:16 Story with the card, saved as a 1080×1920 JPEG and handed to the share sheet (react-native-view-shot + expo-sharing, new native modules); the "Nasıl çalışır" slides show on every signed-out launch (the once-only flag survived reinstalls in the Keychain, so a fresh install skipped them).
- [x] **Feature switches (0074, 2026-11-03)**: `app_config` booleans read by `useAppFlag` (true shows, false hides, no new build): `explore_leaderboard` (Şehrin enleri), `oyunda` (Oyunda card on Kartım and player profiles), `explore_cameras` (Keşfet's camera row), `share_card` ("Kartını paylaş"), `signup_owner_role` (off: the role step is skipped and everyone signs up as a player; claiming a pitch later still works).

### 10g — Sahada+ (digital subscription; possible before the company)
**Decided 2026-10-17:** launch free. Joining stays free (0006, "Şimdilik hizmet bedeli alınmıyor"); the pitch fee is cash at the pitch. The 15 ₺ per-seat fee waits for the company and iyzico (10d).
- [ ] **Sahada+**: a monthly subscription sold through Apple/Google in-app purchase, which an individual developer can sell under GVK 20/B (dedicated bank account, 15% bank withholding, tax-free up to 5.3M TL in 2026; confirm with an accountant).
- Only digital features, never anything tied to one match: card stats and history, organizer tools (recurring matches, team balancing), priority on waiting lists, profile badges. A per-match fee, a seat price or match credits through IAP breaks Apple 3.1.3(e) and Google's billing policy (real-world services must not use IAP).
- Rough take on a 49.99 TL price: about 28–29 TL after VAT, Turkey's digital service tax, the 15% store fee and the 15% bank withholding.
- Before building: decide the feature list and price; Apple Small Business Program and Google's 15% tier; the store payout account; an 20/B istisna belgesi from Dijital Vergi Dairesi. Build with a store-IAP library (e.g. RevenueCat or expo-iap) and server-side receipt checks.

### 10d — Paid features (after the company and iyzico)
- [ ] **Pitch owners**: "Halı saha işletmecisiyim" at sign-up (the free sign-up part is 10i); when a match reaches its minimum the owner approves it or proposes another time; owners pay to create matches; invite owners with the city's match numbers.
- [ ] **Auto-booking (paid)**: at the minimum, book the pitch automatically (partner pitches in the app, others later by an AI phone agent), then tell players by push, WhatsApp and SMS (WhatsApp Business API and İYS needed).
- [ ] **Pitch fee online once the minimum is reached**, so nobody drops out at the last minute (iyzico).
- [ ] **Finance plan**: who pays what (organizer free, players' service fee, owners' fee), written after the first 2–3 pilot matches.

## Open to-dos
- [ ] **Push on real phones** (code done, 0036 on hosted; EAS project `@h.qasemy/sahada` linked 2026-10-03).
  - [ ] You: Apple Developer Program (individual) approved.
  - [ ] You: `! npx eas-cli credentials -p ios` → production → Push Notifications → set up a new key (Apple ID login + 2FA).
  - [ ] Me: `npx expo prebuild -p ios` (adds the push entitlement; not before enrollment, a free team can't sign it), rebuild, install on Sup + iPhone eh, send a test push.
- [x] **Android pass (me)** — app builds and runs on the emulator (`sahada_pixel7`, `E2E_ANDROID=emulator-5554 scripts/e2e.sh local`). Full suite passes on Android (2026-10-11).
  - [x] checkin_gps onward: the emulator ignores `adb emu geo fix` until an app asks; switch e2e location to Maestro `setLocation`, then finish the suite.
  - [x] Re-run the iOS suite after the Android changes (keyboard scroll in `Screen` was Android-only then, both platforms since 10n; flow tweaks in organizer_booking/checkin_code).
  - [ ] Maps on Android need the Google Maps key (below).
- [ ] **Phase 8 accounts (you)** — plan approved 2026-10-03.
  - [x] Sentry account (EU, de.sentry.io), project `hafizullah-qasemi/sahada-mobile` (2026-10-11). `Sentry.init` in `src/app/_layout.tsx`: release builds only, no account or IP (Sentry adds a random install id), phone numbers masked (`maskPhones`). Verified on Sup: a JS event and a native crash both arrive. The Sentry MCP is connected for reading issues.
  - [ ] You: Sentry → Settings → Security & Privacy → Advanced Data Scrubbing: `[Remove] [Anything] from [$user.geo.**]` (Sentry derives a city from the connection even without an IP).
  - [ ] Before store builds: you create a Sentry auth token and store it yourself with `! npx eas-cli env:create` (secret, never in chat/git); me: add the `@sentry/react-native` config plugin (organization, project, `url: https://de.sentry.io/`) and `getSentryExpoConfig` in metro.config.js so stack traces upload readable, then prebuild. Privacy labels: Crash Data + Diagnostics, not linked to the user.
  - [ ] Google Play Console ($25) → create the app.
  - [ ] Google Cloud: Maps SDK for Android API key (restricted to app.sahada.mobile + signing cert).
  - [ ] Firebase project for Android push (FCM): google-services.json + V1 service account key via `eas credentials -p android`.
  - [ ] App Store Connect app record (after the Apple enrollment).
  - [ ] Supabase Auth → test phone number with a fixed OTP for App Store / Play reviewers.
- [x] **OTP on Twilio Verify** (2026-10-02; Vonage's upgrade cost €200). Sign-in SMS through Supabase Auth → Twilio Verify, Turkish wording, Email/anonymous sign-ins off, SMS rate limit raised. The "Saha ekle" pitch-phone SMS was dropped instead of moved (0034/0035); Vonage keys deleted.
  - [ ] Delete the retired `pitch-phone-otp` stub (410) and its `TWILIO_*` Edge Function secrets from the dashboard. (2026-10-12: the function is still deployed; the secrets weren't checked, the CLI isn't logged in.)

## Later (not v1)
Owner web panel (partner pitches publish slots) · pay pitch fee in app (iyzico marketplace, pitch as sub-merchant, release after check-in) · hire-a-goalkeeper marketplace · waitlist · in-app chat · lunch/coffee groups · more cities.
