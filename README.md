# Sahada

**A mobile app for pickup *halı saha* football in Türkiye: find a match near you, take a seat, meet people and keep playing together.**

Website: **[sahada.top](https://sahada.top)** (source in `web/`).

Built solo with Claude Code, spec-first: a product spec as the single source of truth, a phased build plan with acceptance criteria for every phase, and rules for the AI in `CLAUDE.md`.

<p align="center">
  <img src="store/ios/01-kesfet.png" width="22%" alt="Explore matches">
  <img src="store/ios/03-harita.png" width="22%" alt="Map of pitches">
  <img src="store/ios/04-olustur.png" width="22%" alt="Create a match">
  <img src="store/ios/06-kart.png" width="22%" alt="Player card">
</p>

## What it does

- **Find and join matches** nearby on a list or a map, with seats left, distance and your status for each.
- **Organize matches:** create one at any pitch, manage the players, check them in with a rotating QR code and track who paid in cash.
- **Play again with the same people:** crews, ratings and fair-play scores after each match, tournaments and a leaderboard.
- **Every pitch in Türkiye:** an imported directory of halı sahas with phone numbers, ratings and an owner flow, so pitch owners can claim and manage their pitch.
- **Trust and safety:** phone sign-in with SMS codes, no-show tracking, reporting and blocking, and abuse signals recorded server-side.

## Highlights

- **Expo / React Native app** with Expo Router, a token-based design system, and all Turkish copy in one file.
- **Supabase backend** built in SQL: Postgres with row-level security and RPC functions across 74 migrations, plus Deno Edge Functions for phone OTP verification and the pitch-owner import.
- **Tested at the database layer:** 42 pgTAP test files cover the RPC functions and security rules, alongside TypeScript unit tests and Maestro UI flows.
- **Product and launch work alongside the code:** validation, pricing, go-to-market and competitor research in [`founder/`](founder/), marketing playbooks in [`marketing/`](marketing/), and store listing tooling in [`store/`](store/) (scripted screenshots, character-limit checks and an app preview video).

## Run it locally

Needs Node 20+, Docker, the Supabase CLI (`brew install supabase/tap/supabase`) and Xcode or Android Studio. Expo Go does not work, because the app uses native modules.

```bash
supabase start                      # local database with all migrations and demo data; prints the anon key
cd apps/mobile
# apps/mobile/.env:
#   EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
#   EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon key printed above>
npm install
npx expo run:ios                    # or: npx expo run:android
```

Log in with 532 000 00 01 to 05 and the code `123456`; the local stack sends no SMS. On Android the map stays blank unless `GOOGLE_MAPS_ANDROID_KEY` is set at build time.

## Checks

```bash
cd apps/mobile && npm run typecheck && npm test     # TypeScript and unit tests
supabase test db                                    # pgTAP tests (local database)
scripts/e2e.sh local                                # Maestro UI flows, see the script header
```

## Where things are

```
apps/mobile/src/app/         screens (Expo Router)
apps/mobile/src/components/  shared UI
apps/mobile/src/theme/       design tokens (colors, fonts, sizes)
apps/mobile/src/i18n/tr.ts   all Turkish copy
supabase/migrations/         schema, row-level security, RPC functions
supabase/tests/              pgTAP tests
docs/SPEC.md                 product rules (source of truth)
docs/BUILD_PLAN.md           phases, acceptance criteria and status
docs/DESIGN.md               tokens, components, screen map
design/                      approved designs
store/                       App Store and Play listing, screenshots, preview video
founder/, marketing/         product, launch and growth work
CLAUDE.md                    rules for Claude Code
```

Built by [Hafizullah Qasemi](https://github.com/hafeez84).
