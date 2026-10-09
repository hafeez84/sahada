# Store submission notes

Listing texts, screenshots and graphics: `store/` (`store/listing-tr.md` has every field to paste;
`python3 store/make_screenshots.py` rebuilds the images from `store/raw/`; `python3 store/check_listing.py`
checks the character limits).

Answers for the App Store privacy "nutrition label" and the Google Play data-safety form, based
on what the app actually collects (SPEC, migrations, `src/legal/docs.ts`). Re-check when a
feature adds data (payments in Phase 4 will add purchase history).

## Data collected

| Data | App Store type | Play category | Why | Linked to user | Tracking |
|---|---|---|---|---|---|
| Phone number | Contact Info → Phone Number | Personal info → Phone number | Sign-in (OTP); shown to the organizer of a match you joined | Yes | No |
| Name | Contact Info → Name | Personal info → Name | Profile ("Mert K.") | Yes | No |
| Photos (profile, chat) | User Content → Photos or Videos | Photos and videos → Photos | Profile picture, match chat photos | Yes | No |
| Chat messages | User Content → Other User Content | Messages → Other in-app messages | Match group chat | Yes | No |
| Precise location | Location → Precise Location | Location → Approximate + Precise | Nearby matches, distance, GPS check-in (not stored as a trail) | Yes | No |
| Birth year (age shown), gender, position, level, city | User Content → Other User Content | Personal info → Other info | Women-only matches, player card | Yes | No |
| Match history, ratings, reliability | Usage Data → Product Interaction | App activity → Other user-generated content | Core features, trust & safety | Yes | No |
| Device ID (hashed install id) | Identifiers → Device ID | Device or other IDs | Abuse prevention (§9.3) | Yes | No |
| Push token | Identifiers → Device ID | Device or other IDs | Notifications | Yes | No |
| Crash data | Diagnostics → Crash Data, Performance Data | App info and performance → Crash logs, Diagnostics | Sentry (EU), no name/phone attached | No | No |

- **No tracking** (no ads, no cross-app tracking, no data brokers) → no ATT prompt.
- **Data deletion:** in app (Ayarlar → Hesabı sil). Play also asks for a web deletion URL —
  needs the domain (Phase 0); until then an e-mail address on the store listing.
- **Encryption:** HTTPS only, standard OS crypto → `ITSAppUsesNonExemptEncryption = false`.
- **Third parties processing data:** Supabase (EU), Twilio (SMS), Expo/Apple/Google (push),
  Sentry (EU, crashes). Payments (iyzico) when Phase 4 ships.

## Review notes (App Store / Play)

- Sign-in is by SMS code to a Turkish number. Reviewers get a **test number with a fixed code**
  (Supabase Auth → Phone → test phone numbers on the hosted project). Put the number and code in
  "App Review Information" / Play "App access".
- The app is Turkish-only; mention that the reviewer account is in Malatya with seeded matches,
  or create one match before submitting so the lists aren't empty.
- Real-world service: seats are free now; later the service fee is paid by card (external payment
  allowed for real-world services, App Store guideline 3.1.3(e) / Play payments policy).
- Age rating: 17+ is not needed; user-generated chat → answer "yes" to UGC with reporting and
  blocking (both exist: long-press report, Engellenen kullanıcılar).

## Builds

`apps/mobile/eas.json`: `development` (dev client), `preview` (internal distribution; Android
APK), `production` (store, build numbers auto-incremented by EAS). Environment variables live
in EAS (`eas env:list`); nothing secret is in git.
