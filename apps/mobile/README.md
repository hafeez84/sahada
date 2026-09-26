# Sahada — mobile app (Expo)

Phase 1 scaffold: every screen from `design/screens/` built with mock data and working navigation.
Backend (Supabase, payments) comes in Phases 2–8 — see `docs/BUILD_PLAN.md`.

## Run
```bash
npm install
npx expo start          # then press i (iOS simulator) or a (Android emulator), or scan the QR with Expo Go
npm run typecheck       # TypeScript
npm test                # unit tests
```

## Where things are
- `src/app/` — screens (Expo Router). Route map: `docs/DESIGN.md` §3.
- `src/components/` — shared UI, import from `@/components`.
- `src/theme/tokens.ts` — all colors, fonts, sizes.
- `src/i18n/tr.ts` — all Turkish copy.
- `src/lib/mock.ts` — demo data (replace with Supabase queries in Phase 2+).
- `/dev/components` — component gallery (dev only).

## Demo flow
Splash → Welcome → phone (enter 5XXXXXXXXX + tick KVKK) → any 6-digit code → profile → permissions → Explore.
Explore → match → "Yerini ayır" → tick the legal box → pay → demo success/failure buttons.
"+" → create match → tick "I called the pitch" → publish → manage (rotating check-in QR).
