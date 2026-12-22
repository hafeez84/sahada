# Sahada — project rules for Claude Code

Sahada ("on the pitch") is a mobile app for pickup halı saha football in Turkey.
Anyone can create a match for free; strangers reserve seats by paying a small
service fee in the app; the pitch fee is paid in cash at the pitch. The social
goal: people new to a city meet through playing, then keep playing together.

Working name "Sahada" is a placeholder until trademark/store checks are done.

## Where the details live (read on demand, do not import)
- `docs/SPEC.md` — product rules: match lifecycle, payments, refunds, trust, fraud. Source of truth for business logic.
- `docs/BUILD_PLAN.md` — phased plan. Work one phase at a time; each phase lists tasks and acceptance criteria.
- `docs/DESIGN.md` — design tokens, components, screen inventory.
- `design/fifa/<Screen>.dc.html` (+ `<Screen>Light.dc.html`) — the approved FIFA-style designs, dark and light; canvas: https://claude.ai/artifact/8hn8NJJfAuN67SHtd6nKry. ALWAYS read the design of the screen you are building before writing its UI, and compare your result against it in both schemes. `design/screens/*.png` is the previous look (archive).
- `design/html/<Screen>.html` — the same screens as plain HTML with inline CSS. Use it for exact values (sizes, spacing, colors, copy). `design/html/index.html` is a gallery of all screens.
- `supabase/migrations/` — database schema, RLS and RPC functions.

## Stack (do not swap without asking)
- Expo SDK 57 + React Native 0.86 + TypeScript (strict) + Expo Router (file-based routes in `apps/mobile/src/app/`).
- Supabase: Postgres, Auth (phone OTP), Storage (avatars), Edge Functions (Deno), pg_cron.
- TanStack Query for server state, zod for validation, react-hook-form for forms.
- Payments: iyzico hosted checkout form opened in a WebView. Card data never touches our code.
- Maps: react-native-maps. Location: expo-location (check-in is by location; no QR/camera since 10j). Push: expo-notifications.
- Icons: lucide-react-native (stroke 2, matches mockups). Fonts: Barlow Condensed (headings, numbers) + Barlow (body) via @expo-google-fonts.

## Repo layout
```
apps/mobile/            Expo app (Phase 1 scaffold DONE: all screens with mock data)
  src/app/              routes (see DESIGN.md screen inventory for names)
  src/components/       shared UI (T, Icon, Button, Chip, Card, ProgressBar, Avatar, Sheet, Switch, TabBar, MatchCard, …) — import from '@/components'
  src/theme/tokens.ts   colors, type, spacing, radii — the ONLY place colors/fonts are defined
  src/lib/              format.ts (money/dates, tested), types.ts (DB-shaped types), mock.ts (Phase 1 data — replace with Supabase queries)
  src/i18n/tr.ts        all user-facing strings (Turkish)
supabase/
  migrations/           SQL, numbered
  functions/            edge functions: payments-init, payments-callback, payments-refund-worker, notify
  tests/                pgTAP tests (supabase test db)
web/                    static website for the domain (landing, KVKK, terms, support, account deletion, /m/{code} share links); Vercel root directory = web, no build step
docs/  design/
```

## Hard rules
- Money is integer kuruş everywhere (15 ₺ = 1500). Format only at the UI edge: `formatTRY(1500)` → "15 ₺".
- Timezone is Europe/Istanbul. Store timestamptz; display in local time.
- All state changes to matches, participants, payments go through Postgres RPC functions or Edge Functions. The app never writes those tables directly (RLS denies it).
- Never trust the client for prices, capacity, deadlines, or payment status. The server recomputes.
- Payment callbacks must be idempotent and verify amount + conversationId (= payments.id) with iyzico before marking success.
- Secrets (iyzico keys, QR signing secret) live only in Edge Function env / private tables. Never in the app bundle. Only `EXPO_PUBLIC_*` vars go to the client.
- UI copy is Turkish, from `src/i18n/tr.ts`. No hard-coded strings in components.
- No colors, font sizes or radii outside `src/theme/tokens.ts`.
- Accessibility: every touchable has an accessibilityLabel; touch targets ≥ 44pt; text contrast ≥ 4.5:1.
- Visual check is mandatory for UI work: after building or changing a screen, run `/check-screen <Screen>` (or do the same steps by hand: `scripts/shot.sh <Screen> ios`, open the app screenshot and compare it with `design/fifa/<Screen>.dc.html` (dark and light), fix every difference, repeat up to 3 rounds). A screen is not done until this passes.
- Keep the scope of each task to what was asked. If a SPEC rule seems wrong, say so instead of silently changing it.

## Commands
- `cd apps/mobile && npx expo start` — run the app (press i = iOS simulator, a = Android emulator)
- `npm run typecheck` and `npm test` (in apps/mobile) — must pass before a phase is done
- `/dev/components` route — gallery of every component (dev only)
- `supabase start` / `supabase db reset` — local DB with migrations + seed
- `supabase test db` — run pgTAP tests
- `scripts/shot.sh <Screen> [ios|android]` — screenshot the running simulator/emulator next to its design
- `/check-screen <Screen>` — Claude Code command: screenshot, compare with design, fix, repeat
- `scripts/e2e.sh local` / `scripts/e2e.sh hosted <phone> <otp>` — Maestro UI flows (`apps/mobile/.maestro/`) on the booted iOS simulator; header of the script says how to point Metro at each backend
- `supabase functions serve` — run edge functions locally
- `node web/build.mjs` — rebuild the website's text pages after changing `src/legal/docs.ts` (output is committed); preview with `python3 -m http.server -d web 4173`

## Workflow
- Start each phase in plan mode: read the phase in `docs/BUILD_PLAN.md`, propose a plan, wait for approval.
- After each phase: typecheck, tests, then a git commit named `phase-N: <summary>`.
- When I correct the same thing twice, add the rule to this file.
