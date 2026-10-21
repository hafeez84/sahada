# Paid ads: launch setup and decision rules

Budget: about 10,000 TL for the first month (founder decision, 20 Oct 2026), of which about 5,000 TL is ads (`founder/go-to-market.md`). Goal: first matches played, not installs.

## The tracking decision (made for launch)

Meta's "App promotion → installs" objective needs the Meta SDK (or an attribution partner) inside the app to see installs; without it Meta can't optimise or report. Adding it means the iOS tracking prompt, a KVKK notice change and new store privacy labels.

**Decision for the first month: no ad SDK.** Run **Traffic** campaigns that send people to the store page, with a per-ad link (UTM on Play, campaign link on the App Store), and judge each ad on the in-app "Bizi nereden duydun?" answer plus the store consoles. At 300 TL a day per city there aren't enough installs (Meta needs about 50 conversions a week per ad set) for install optimisation to learn anyway. Revisit when spend passes about 1,000 TL a day or a second wave starts.

## Account and campaign structure

```
Meta Business (company tax number once it exists; until then the founder's)
├── META_Traffic_Malatya_Launch_2026Q4   (300 TL/day, opens only after the city gate)
│   └── Ad set: Malatya + 20 km, 18–34, Turkish, Advantage+ placements off → Reels + Stories
│       ├── A1 Reel 4 (newcomer)
│       ├── B1 Reel 2 (captain)
│       └── C1 Day 2 carousel (tonight)
└── META_Traffic_Samsun_Launch_2026Q4    (same, Samsun + 20 km)
```

- Targeting broad (age + city radius); the creative does the targeting (newcomer vs captain vs women).
- No interest stacking; exclude nothing yet (no customer list).
- Naming: `META_<Objective>_<City>_<Angle>_<YYYYQn>`.

## Budget plan (ads only, first month)

| Week | Malatya | Samsun | Rule |
|---|---|---|---|
| 1 | 0 | 0 | Captains and posters only; ads off until the gate (3 open matches each weeknight) |
| 2 | 300 TL/day × 4 days | 0 | First city that passes the gate goes first |
| 3 | 300 TL/day × 4 days | 300 TL/day × 4 days | Second city only if it passes too |
| 4 | Winners only | Winners only | Total ads ≈ 5,000 TL incl. the 20% fees and withholding |

Raise a winning ad set's budget by at most 20% every 3 to 5 days.

## Decision rules (low volume: no fixed kill rules)

- Give each ad at least 1,000 impressions and 2 days before judging.
- Primary metric: **cost per first match played** = ad spend ÷ players who answered that source and checked in at a first match. Secondary: cost per store visit.
- Kill an ad when, after 2,000 impressions, its CTR is under half the ad set's average and no first match is attributed to it.
- Pause a whole city's ads when weekday evenings drop under 3 open matches (an empty map wastes every lira).
- Retarget (from week 3, video viewers 50%+): "Bu akşam yakınında [N] maç var", with a different angle than the one they ignored.

## Later channels

- **Apple Search Ads (Basic or Advanced):** bid on "halı saha", "halısaha", "maç bul", "eksik oyuncu", "malatya halı saha", plus the brand once known. Small daily cap (100 to 150 TL), wave 2.
- **Google App campaigns (Android, 77% of traffic):** need Firebase/Google Analytics events in the app first ("first_match_joined"); wave 2.
- **TikTok:** organic first (weekly match clips); paid only once a clip performs organically.

## Pre-launch checklist

- [ ] Meta Business account and ad account (company tax number when it exists)
- [ ] Store links with campaign tags per ad
- [ ] "Bizi nereden duydun?" live in the app (Claude builds on "go")
- [ ] Reel 4 voice on ElevenLabs Starter; AI label on Higgsfield footage
- [ ] Weekly Monday review (`founder/metrics-dashboard.md`)
