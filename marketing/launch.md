# City launch plan: Malatya first, Samsun second

## Readiness gate (SLC)

- **Simple:** one job: find or fill a halı saha match near me. Pass.
- **Lovable:** the card, the live lobby, "Kadrodasın!", automatic check-in. Pass, pending real players' reactions.
- **Complete:** sign-in, find, join, remind, check in, rate, repeat all work (55 automated flows pass). Gaps before a public launch:
  - iOS push needs the Apple Developer account (reminders are the no-show defence)
  - Android has no map until the Google Maps key is in the build
  - the final domain (store links, share links, privacy URL)
  - "Bizi nereden duydun?" (attribution)
  - Supabase Pro (backups)

The product side passes the gate; launch is blocked only by accounts and the domain. Don't add features before launch (no "one more feature").

## Phases mapped to Sahada

| Phase | What it means here | Owner | Exit rule |
|---|---|---|---|
| 1 Internal | Founder + friend + testers on the live backend (test numbers 905550000101..105) | Founder | 5 real matches played end to end |
| 2 Alpha | 20 Malatya captains, set up 1:1 at 3 pitches; TestFlight / internal Play testing | Founder | 10 captains post a second match themselves |
| 3 Beta | Captains' WhatsApp groups join through match links; WhatsApp channel "Sahada Malatya" | Founder + captains | 3 open matches every weekday evening for 1 week (the city gate) |
| 4 Early access | Stores live; Instagram/TikTok organic; student pages; no paid ads yet | Founder | Gate holds 1 more week |
| 5 Full launch | Instagram ads 300 TL/day, micro page package, "Sahada Kupası" weekend | Founder | Monday reviews against 60/40/10 |

Samsun repeats phases 2 to 5 starting 2 weeks after Malatya reaches phase 4.

## Owned, rented, borrowed

- **Owned:** the app itself (push, in-app cards), WhatsApp channels per city, the match share links. Everything else should lead here.
- **Rented:** Instagram and TikTok (@sahada), App Store and Google Play listings (`store/`).
- **Borrowed:** student and city pages, pitch owners' desks and accounts, local players who film, city news sites, university sports clubs.

Product Hunt, Hacker News: not used (wrong audience).

## Pre-launch QA (per city)

- [ ] Sign-in with a real SMS on a real Android and a real iPhone (Twilio Verify, Turkish numbers)
- [ ] Push reminder arrives at 1 h and 10 min on both (needs APNs + FCM)
- [ ] Check-in by location at one real Malatya pitch; organizer "Geldi" works
- [ ] Share link from WhatsApp opens the app (or the store) on the final domain
- [ ] Android map renders (Maps key)
- [ ] Store listing on the final domain links; reviewer test number in both consoles
- [ ] KVKK notice and terms hosted on the domain; postal address filled
- [ ] Supabase Pro; daily backup verified
- [ ] Sentry receiving release crashes; ages in profile 18+ only
- [ ] `app_config.explore_leaderboard` = false until the city has 30 check-ins a month

## Launch week run-of-show (Malatya)

| Day | Morning | Evening |
|---|---|---|
| Mon | Stores live; promo text "Malatya'da bu hafta [N] maç"; Reel 4 pinned | Founder hosts or plays a match; WhatsApp channel post 18:30 |
| Tue | Student page package goes live (Reel + Stories) | 21:00 rescue: Stories with matches still 1 to 2 short |
| Wed | Pitch posters checked at 3 pitches | Founder at a pitch; film for TikTok |
| Thu | Ads on at 300 TL/day (if the gate held) | Captain spotlight Reel |
| Fri | City news pitch: "Malatya'da yeni uygulama: halı sahada eksik kalmayın" | Stories ×3 "bu akşam" |
| Sat | "Sahada Kupası" announcement for week 2 | Live Stories from pitches |
| Sun | Monday review prep: matches played, fill rate, first matches by source | Goals of the week post |

Every message and comment answered the same day. Any bug: fix, rebuild, and say so in the WhatsApp channel.

## After launch: keep launching

Each shipped feature is a small launch inside the city: "share my card" (Stories sticker + Reel), Sahada+ (captains first, Kurucu Kaptan free months), the first women's match, the monthly "Şehrin enleri" once there are enough players.
