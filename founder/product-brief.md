<!-- /founder:product-brief · 2026-10-20 · input: Sahada (see founder/facts.md, docs/SPEC.md, the launch marketing plan). Pre-launch; launching free in Malatya + Samsun. -->
# Sahada product brief

Assumption: the brief covers the free launch only (no service fee, pitch fee in cash). Paid features are out of scope until the 6-week pilot passes.
Assumption: "first 90 days" starts on the launch day in Malatya and Samsun, which is not set yet.

## Problem

A weekly halı saha game needs 10 to 14 players, and the organizer is almost always 2 to 3 short. Today the fix is a WhatsApp group message ("eksik var"), a post in a city group, or calling friends one by one. It fails in three ways:

- **Newcomers have no group to ask.** 2,475,019 people changed province in 2025; the largest group was 20 to 24 year olds (480,185) and 406,144 moved for education ([TÜİK via Milliyet Uzmanpara](https://uzmanpara.milliyet.com.tr/uzmanpara/turkiyenin-2025te-goc-haritasi-belli-oldu-7622909)). Each arrives in a city without a football group.
- **Captains carry all the risk.** The organizer books the pitch, chases players and pays the shortfall when people drop out.
- **No-shows go unpunished.** A WhatsApp "+1" costs nothing to break.

Who feels it most: the captain who runs a weekly game, and the newcomer who wants one.

## Target audience

Primary: **men aged 18 to 30 who moved to Malatya or Samsun in the last 2 years (students, newly posted teachers and civil servants) and want a weekly game but know fewer than 10 local players.** Captains short of players are the supply side that makes the app useful for them.

Full personas: run `/founder:persona-gen`.

## Value proposition

Sahada helps football players in Turkish cities get into a halı saha game tonight by showing every open match near them on a map with seats they can take in two taps, unlike WhatsApp groups and "eksik var" posts, which only reach people you already know and track nobody's attendance.

## Core features (MVP, all built)

| Feature | What it does | Why launch needs it |
|---|---|---|
| Phone sign-in | Number + 6-digit code, no password | Players join from an ad in under a minute; competitor reviews complain about failed password resets |
| Keşfet: list and map | Open matches within 25 km, plus every pitch in Türkiye on the map | The newcomer's whole job: find a game near me tonight |
| Maç kur | Pick a pitch, time, format and price; publish | Without supply from captains there is nothing to find |
| Take a seat + lobby | Join a team slot; squad fills live; match confirms at its minimum | The moment a stranger becomes a teammate |
| Location check-in + no-show record | The app checks a player in at the pitch; the organizer marks "Geldi" or removes an unreliable player | Trust: people who sign up actually come |
| Player card + ratings | FIFA-style card that teammates' ratings move after each match | The reason to come back and share; no rival has it |
| Invite + crews | Share a match to WhatsApp/SMS; save a squad as a crew; repeat a match | Turns one match into a weekly habit |

## Success metrics (first 90 days, per city)

| Metric | Type | Target |
|---|---|---|
| Open matches on weekday evenings | Leading (supply) | 3 or more every evening, about 20 a week |
| New sign-ups who join a match within 7 days | Leading (activation) | Baseline in weeks 1 to 2, then +10 points |
| Matches that reach their minimum players | Outcome | Over 60% |
| Players who play again within 14 days | Retention | Over 40% |
| No-shows among joined players | Trust | Under 10% |

The last three are the kill/continue targets already in the build plan. Spend is judged on cost per first match played, not per install.

## Risks and assumptions

1. **Captains will post their regular games in the app instead of only WhatsApp.**
   Test (2 weeks, about 2,000 TL in tea and jerseys): meet 20 captains at 3 Malatya pitches, set up their next match with them 1:1. Pass: 10 or more post a second match without help.
2. **Strangers will join a game where they know nobody.**
   Test (2 weeks, about 3,000 TL in Instagram ads at 300 TL a day for 10 days): run "Yeni şehir, yeni takım" ads in Samsun pointing to 5 seeded matches. Pass: 15 or more strangers join and 12 or more show up.
3. **Check-in and the no-show record keep no-shows under 10%.**
   Test (free, during tests 1 and 2): compare check-ins with joins on the first 20 matches. Pass: 9 of 10 joined players check in.

All three fit inside the 10,000 TL launch budget.

## Go-to-market snapshot

| Channel | What to do | Estimated cost per player who joins a match |
|---|---|---|
| Partner pitches and captains | QR posters at 3 pitches per city; 20 captains per city set up 1:1 | Estimate: 50 to 150 TL (posters and kits about 5,000 TL ÷ 40 to 100 players) |
| Instagram app ads, per city | 300 TL a day, city + 20 km, Reels first | Estimate: 100 to 300 TL. Arithmetic: 2 to 10 TL a click (Yellowstar 2026, cited in the launch plan), about 1 in 3 clicks installs, about 1 in 3 installs joins a match |
| Local Instagram pages | One Reel + two Stories with a city or university page | Estimate: 150 to 400 TL (a 15,000 TL package ÷ 40 to 100 joiners) |

Growth tactic: **every match is an ad.** The lobby share link shows "6/12, 2 yer kaldı" to the organizer's own WhatsApp group, and the player card after the match is an image people post. Make sharing the card one tap from the rating screen.
