# Signup audit (phone + code, profile)

Flow: Welcome → "Telefonla devam et" → phone (10 digits, KVKK/terms box pre-ticked) → 6-digit SMS code → profile setup (one screen) → card → permissions.
Type: B2C, free, mobile, high-intent visitors (from ads and match links).

## What's already right

- **Passwordless:** phone + code, no password (the main complaint in competitors' reviews).
- **Autofill:** phone field uses `textContentType=telephoneNumber` / `autoComplete=tel`; the code field uses `oneTimeCode` / `sms-otp`, so iOS and Android offer the SMS code above the keyboard.
- **One profile screen,** full name in a single field (split into first/last automatically).
- Retry on "Kod gönder" and a resend path.

## Findings

| Issue | Impact | Fix | Priority |
|---|---|---|---|
| Sign-in comes before any value (see `onboarding.md` #1) | High | Browse matches first; ask for the phone at "Maça katıl" | High (post-launch test) |
| Profile asks 7 things (name, birth year, city, positions, level, gender, owner question) before value | Medium | Required now: name, birth year (18+ rule), position. City: prefilled by GPS (done). Level: default "Orta" preselected. Gender: needed for women-only matches; keep but preselect nothing and allow "Belirtmek istemiyorum"? Only if women-only checks allow it (they need gender), so keep as is. Owner question: Hayır preselected (done) | Medium |
| No line telling why the phone is needed | Low | Under the field: "Numaran sadece giriş için ve katıldığın maçın organizatörü görür." | Quick win |
| No time expectation | Low | Welcome subtitle: "30 saniyede kayıt, şifre yok." | Quick win |
| SMS cost and delivery in Türkiye (Twilio) | Medium (cost + failed codes) | Watch Twilio Verify delivery rate weekly; consider a Turkish SMS provider via Supabase's SMS hook later (BUILD_PLAN Phase 0 note) | Medium |
| Sign in with Apple / Google missing | Unknown | Not needed while phone is the identity (one account per number is a trust rule). Skip; revisit if sign-up completion < 70% | Low |

## Quick wins (same day, copy only; `src/i18n/tr.ts`)

1. Welcome subtitle: "30 saniyede kayıt, şifre yok."
2. Phone screen helper: "Numaran sadece giriş için. Katıldığın maçın organizatörü görür, başka kimse görmez."
3. Code screen: show the number with a "Numarayı değiştir" link (check it exists) and "Kod gelmedi mi? 30 sn sonra tekrar gönder".

## Metrics

Welcome → phone entered → code sent → code verified → profile saved; split by platform and source. Target: 80% of people who enter a number finish the profile. A drop at "code verified" means SMS delivery, not UX.

## Tests (after volume)

- Browse-first vs sign-in-first (activation, not sign-ups).
- Gender field placement: in signup vs asked when someone first opens a women-only match.
