# Experiments at small scale

Reality check: with hundreds of new players per city per month, an A/B test inside the app can only detect big effects. From the skill's table: at a 10% baseline, a 50% lift needs about 550 users per variant; a 20% lift needs about 3,000. So:

- **Inside the app (first 3 months):** only bold changes with big expected effects, run sequentially (before/after by week) when users are too few for a split, and labelled "directional".
- **Store pages:** use the stores' own experiments (Google Play Store Listing Experiments, Apple Product Page Optimization); they have the traffic and the stats.
- **Ads:** Meta splits automatically; judge on cost per first match (see `ads.md`), not CTR alone.

## Backlog (ICE: impact, confidence, ease; 1–10)

| # | Hypothesis | Primary metric | Guardrail | I | C | E | ICE | How |
|---|---|---|---|---|---|---|---|---|
| 1 | Because new users can't see matches before signing in, showing a read-only Keşfet first will raise first-session joins by 50%+ | Joined a match within 7 days of install | Sign-up completion | 9 | 6 | 4 | 6.3 | Sequential (2 weeks each), then split when volume allows |
| 2 | Because the card step sits before value, moving "Kartını ayarla" after the first match will raise first-session joins | Same | Card adjustments made | 6 | 6 | 8 | 6.7 | Sequential |
| 3 | Because evening is decision time, the day-1 push at 18:30 will get more joins than 12:00 | Joins within 24 h of the push | Push opt-outs | 5 | 6 | 9 | 6.7 | Split by user id parity (cheap) |
| 4 | Because "halı saha" search intent is local, a first screenshot naming the city ("Malatya'da bu akşam maç var") beats the generic one | Store page → install | none | 7 | 5 | 9 | 7.0 | Play Store Listing Experiment (Malatya users can't be targeted; run as a general test) |
| 5 | Because reliability is the edge, an ad leading with "Gelen belli, gelmeyen belli" beats the newcomer angle on cost per first match | TL per first match | CTR floor | 6 | 4 | 9 | 6.3 | Meta ad set, two ads |
| 6 | Because players forget the match is tracked, adding "Sahaya gelince otomatik işaretlenirsin, gelmezsen profiline yazılır" to the 1 h reminder will lower no-shows | No-show rate | Opt-outs | 6 | 5 | 8 | 6.3 | Sequential by month |

Start with 4 (store, no code) and 3 (one line of code), then 2, then 1.

## Rules

- One change per test; write the hypothesis before launch; decide the duration up front (2 weeks minimum, full weeks).
- Don't stop early; label every result with its sample size ("38% vs 31%, n = 120 / 115, directional").
- Log each test in `marketing/experiments.md` (create on the first test) with the result and the reusable pattern.
