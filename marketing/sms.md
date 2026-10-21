# SMS and WhatsApp

**Decision: Sahada sends no marketing SMS or WhatsApp messages.** Turkish commercial messaging needs İYS registration and recorded opt-in; the app promises not to (tr.ts consent screen). The US rules in the skill (TCPA, 10DLC) don't apply.

## What exists and is allowed

| Message | Sender | Status |
|---|---|---|
| Sign-in code | Sahada via Twilio Verify | Transactional (OTP), allowed without İYS. Keep it code-only, no promotion in the text |
| "Davet et" by SMS or WhatsApp | The user's own phone (share sheet) | Person-to-person, not Sahada's commercial message; no İYS needed. The text now includes seats left (copywriting.md) |
| Reminders, match confirmed, card moved | Push | Already the lifecycle channel (founder/email-sequence.md) |

## Invite text check

"Halı saha maçına gel! Kuzey Park · 24 Eki Cum 21:00, 3 yer kaldı. Yerini buradan ayır: https://<domain>/m/AB12CD" ≈ 115 characters; Turkish letters (ı, ç, ş) force UCS-2, so it's 2 SMS segments on the user's plan. Acceptable (Turkish plans are bundles) and WhatsApp is the main path anyway. Keep the domain short (e.g. `sahada.futbol`) so the link doesn't push it to 3 segments.

## OTP cost watch

Twilio Verify to Turkish numbers is the biggest variable cost at launch (`founder/pricing-strategy.md` estimates ~5 TL per code). Check Twilio usage weekly during the ad weeks; if fraud-like bursts appear (many codes, no sign-ups), turn on Twilio's Fraud Guard / geo-permissions limited to +90.

## Later (only with the company)

WhatsApp Business API for transactional utility templates ("Maçın onaylandı") could replace some pushes for players who disabled notifications. Needs Meta business verification, opt-in in the app, and per-message fees. Not worth it before 1,000 active players.
