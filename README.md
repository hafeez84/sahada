# Sahada

Starter kit + Phase 1 app: all screens built with mock data (`apps/mobile`), plus everything Claude Code needs for the next phases.

```
apps/mobile/                    Expo app — all 30 screens, components, tokens, mock data (runs today)
CLAUDE.md                       project rules (Claude Code reads this automatically)
docs/SPEC.md                    business rules: lifecycle, payments, refunds, trust, fraud
docs/BUILD_PLAN.md              8 phases with copy-paste prompts + acceptance criteria
docs/DESIGN.md                  tokens, components, screen → route map, logo
design/screens/*.png            the 34 approved screens as images (Claude Code can view them)
design/html/*.html              same screens as plain HTML; open design/html/index.html in a browser
supabase/migrations/0001_init.sql   schema, RLS, core RPCs (tested on Postgres 16)
supabase/migrations/0002_cron.sql   lifecycle schedule (needs pg_cron)
scripts/shot.sh                 screenshot the simulator next to a design
.claude/commands/check-screen.md    /check-screen <Screen>: screenshot → compare → fix loop
.env.example
```

## Start
1. `cd apps/mobile && npm install && npx expo start`, press `i` (iOS) or `a` (Android) — the app runs with demo data.
2. Do Phase 0 in `docs/BUILD_PLAN.md` (accounts, iyzico sandbox, Supabase project).
3. From the repo root run `claude` and start with the Phase 1 prompt (device polish), then Phase 2.
4. After each phase: check acceptance criteria, commit, `/clear`, next phase.

## Notes on 0001_init.sql
- Written for Supabase (uses `auth.users`, `auth.uid()`, roles `authenticated`/`service_role`).
- Smoke-tested on plain Postgres 16 with auth stubs: match creation + organizer limits, RLS blocking direct writes,
  seat reservation, idempotent payment callbacks, late callback after hold expiry, booking window → confirmed,
  refund on ≥24 h cancel, QR + GPS check-in (and far-GPS rejection), disputed/played transitions,
  partner auto-confirm, not-filled cancellation with refunds.
- After deploying, set the check-in secret once:
  `insert into private.secrets values ('checkin_hmac', encode(gen_random_bytes(32), 'hex'));`
- Later-phase RPCs (list_matches, ratings, crews, reports, risk, trust, delete_account) are listed as TODO at the bottom.
