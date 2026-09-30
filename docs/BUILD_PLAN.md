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
- [ ] Domain for share links (e.g. sahada.app — check availability) and trademark search at TÜRKPATENT for the final name.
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
4. Push notifications: register Expo push tokens in devices table; notifications table + Edge Function notify that sends via Expo push API; enqueue notifications from the lifecycle functions for every trigger in SPEC §10. Notifications screen with read state. Deep links from pushes open the right screen. TODO — the in-app Notifications screen reads real rows already (phase-5a), but nothing sends an actual push yet, and the two purely time-based triggers ("1 hour before", "1 seat left") aren't wired (they need a periodic scan, not a state transition — natural to build alongside real delivery so both are tested together). Needs a real device to verify, which ate a lot of this project's session time to get working at all — budget for that.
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
3. CheckIn screen: expo-camera barcode scanning + "Konumla gir". TODO — only the GPS half is wired. Needs expo-camera added (not currently a dependency) + app.json camera permission strings + a native rebuild — deferred alongside Phase 5's push notifications, same "needs a real device" category. The scan button is visibly disabled, not silently faked.
4. RateMatch: submit_ratings(match_id, ratings jsonb) with Geldi/Gelmedi flags; only checked-in raters and ratees; 48 h window. DONE.
5. Reliability + fair-play averages recomputed after played matches (SPEC §7.5, rating-ring exclusion from §9.2). Profile screen live. DONE — rating-ring exclusion from §9.2 is Phase 7 (risk scoring) scope, not done here.
6. "Haftaya aynı saat?" → repeat_match(match_id) with 24 h priority window; crews: create_crew_from_match, crew list, "Bu ekiple maç kur" pre-fills CreateMatch. DONE except the CreateMatch pre-fill (see note above).
Tests for check_in (bad code, old code, far GPS, outside window), ratings rules, repeat priority window. DONE — supabase/tests/checkin_ratings_test.sql, 17 assertions.
Plan first.
```

Acceptance
- [ ] Two phones at the same location: organizer shows QR, player scans, both see "Geldi". (blocked on TODO #3 above — the GPS path works today, camera scanning doesn't yet)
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

Acceptance
- [ ] Simulated card-testing (5 failed payments in an hour) blocks payments for that user.
- [ ] Reporting + blocking hides matches both ways.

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
- [ ] Metrics dashboard (SQL or PostHog): confirmation rate, 14-day repeat rate, no-show rate, refunds, organizer booking timeouts.
- [ ] Kill/continue review after 6 weeks (targets: >60 % confirmation, >40 % repeat, <10 % no-show).

---

## Later (not v1)
Owner web panel (partner pitches publish slots) · pay pitch fee in app (iyzico marketplace, pitch as sub-merchant, release after check-in) · hire-a-goalkeeper marketplace · waitlist · in-app chat · lunch/coffee groups · more cities.
