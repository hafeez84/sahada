# Sahada

Mobile app for pickup halı saha football in Türkiye: find a match near you, take a seat, meet people, keep playing together.
Expo (React Native) app in `apps/mobile`, Supabase backend (Postgres + RLS + RPC, phone OTP auth) in `supabase/`.

## Run the app against the deployed backend
You need a Mac with Xcode (or Android Studio with an emulator) and Node 20+.
Expo Go does not work (the app uses native modules), so build it once with `expo run`.

```bash
git clone git@github.com:hafeez84/sahada.git
cd sahada/apps/mobile
# put the .env you got from Hafiz here (apps/mobile/.env); it is not in git
npm install
npx expo run:ios        # or: npx expo run:android   (first build takes a while)
```
After the first build, `npx expo start` is enough (press `i` / `a`).

`apps/mobile/.env` holds only two public values (the app bundle ships them anyway):
```
EXPO_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon key>
```

**Signing in:** Turkish mobile numbers only (`5XX XXX XX XX`); the code comes by SMS. Without a Turkish number,
ask Hafiz for a test number with a fixed code. You must be 18+.

**This is the live backend.** Matches you create are visible to real players in that city, so cancel test
matches when you are done.

**Android map:** stays blank unless `GOOGLE_MAPS_ANDROID_KEY` is set when building. iOS maps need no key.

## Run everything locally instead (optional)
Needs Docker and the Supabase CLI (`brew install supabase/tap/supabase`).
```bash
supabase start          # local DB with all migrations + demo data; prints the anon key
# apps/mobile/.env: EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 and that anon key
```
Log in with 532 000 00 01 … 05, code `123456` (no SMS is sent).

## Checks
```bash
cd apps/mobile && npm run typecheck && npm test     # TypeScript + unit tests
supabase test db                                    # pgTAP tests (local DB)
scripts/e2e.sh local                                # Maestro UI flows, see the script header
```

## Where things are
```
apps/mobile/src/app/         screens (Expo Router)
apps/mobile/src/components/  shared UI
apps/mobile/src/theme/       design tokens (all colors, fonts, sizes)
apps/mobile/src/i18n/tr.ts   all Turkish copy
supabase/migrations/         schema, RLS, RPC functions
supabase/tests/              pgTAP tests
docs/SPEC.md                 product rules (source of truth)
docs/BUILD_PLAN.md           phases and status
docs/DESIGN.md               tokens, components, screen map
design/                      approved designs (fifa/ = current look)
store/                       App Store / Play listing and screenshots
CLAUDE.md                    rules for Claude Code
```
