<!-- /founder:metrics-dashboard · 2026-10-20 · input: Sahada: marketplace for pickup halı saha matches. Existing admin metrics screen Yönetim → Metrik (admin_metrics RPC 0038: confirmation rate, 14-day repeat, no-show, refunds, booking timeouts). Supabase/Postgres backend. -->
# Sahada metrics dashboard

## Stage

**Pre-launch, moving to post-launch (0 to 100 users).** The live database on 2026-10-20 has 9 profiles (founder and testers), 25 test matches and 0 played matches. So the next 90 days are about engagement and liquidity: do matches fill, do people come, do they come back. Revenue metrics don't apply until Sahada+ turns on (`pricing-strategy.md`).

For a two-sided pickup market, the headline number is **matches played per week per city**. Everything below feeds it.

## The five metrics (weekly, per city)

**1. Matches played per week**
- Definition: matches with status "played" whose kick-off fell in the week, per city.
- Now: 0. Calculate: `select pt.city, count(*) from matches m join pitches pt on pt.id = m.pitch_id where m.status = 'played' and m.starts_at >= date_trunc('week', now()) group by 1`.
- Target: 8 by day 30, 14 by day 60, 20 by day 90.
- Decision: whether a city gets paid spend and when the next city opens.
- If below: stop ads in that city; the founder hosts 3 matches that week and calls the 5 most active captains.

**2. Fill rate (matches reaching their minimum)**
- Definition: % of matches whose kick-off passed this week that reached `min_players` (confirmed or played). Already in Yönetim → Metrik as the confirmation rate.
- Target: 50% / 55% / 60%.
- Decision: whether supply is too thin or too spread out.
- If below: steer captains to 5v5 and 6v6 and to the busiest hours (20:00 to 22:00); merge two half-full matches.

**3. Activation (first match within 7 days)**
- Definition: % of players who signed up in a week and checked in at a match within 7 days.
- Calculate: profiles created in week W joined to participants with status `checked_in` and `starts_at` within 7 days of sign-up.
- Target: 15% / 20% / 25% (estimate; set the real baseline in weeks 1 to 2).
- Decision: whether ads bring people who play, or just installs.
- If below: retarget installed-not-joined players with "Bu akşam 3 maç var" pushes; cut the ad set with the worst rate.

**4. 14-day repeat**
- Definition: % of players who checked in at a match and checked in again within 14 days. In Yönetim → Metrik.
- Target: 30% / 35% / 40% (the kill/continue line is 40%).
- Decision: whether the product is a habit or a one-off.
- If below: push "repeat this match" to every organizer the day after; crews invite 24 hours before.

**5. No-show rate**
- Definition: joined players marked `no_show` ÷ all joined players at matches that started. In Yönetim → Metrik.
- Target: under 15% / under 12% / under 10%.
- Decision: whether trust holds; this is the edge over WhatsApp.
- If below target (too high): make organizers see show-up rates before accepting; remove players with 2 no-shows in 30 days.

## Metrics to ignore

| Metric | Why it feels important | Why it misleads | Track instead |
|---|---|---|---|
| App downloads | The ad dashboard shows it first | An install in a city with no matches is a future uninstall | Activation (#3) |
| Instagram followers | Visible to everyone | Followers from outside Malatya and Samsun can't play | Matches played (#1) |
| Total sign-ups | It only goes up | Hides that most never join | Weekly active players who checked in |
| Matches created | Looks like supply | An unfilled match is a broken promise | Fill rate (#2) |
| Pitches in the catalogue (4,338) | Great slide number | Listings aren't supply; captains are | Open weekday-evening matches per city |

## Tracking setup

| Need | Tool | Cost | Setup |
|---|---|---|---|
| Product analytics | Supabase SQL on the live data (already there) + Yönetim → Metrik | Included in Supabase Pro, $25 a month | 1 day to add per-city filters |
| Event funnels (optional, wave 2) | PostHog, 1M events a month free ([pricing](https://posthog.com/pricing)) | $0 at this scale | 0.5 day (needs a KVKK notice update) |
| Revenue | None until Sahada+; then App Store Connect and Play Console reports | $0 | 0 |
| Attribution | "Bizi nereden duydun?" question after sign-up | $0 | 1 day |
| Feedback | The in-app report screen + a WhatsApp channel per city | $0 | Done |
| Crashes | Sentry (already set up) | Free tier | Done |
| Dashboard | A Google Sheet filled from 5 saved SQL queries every Monday | $0 | 1 hour |

**Events to track** (most already exist as database rows):
1. `signup_completed`: profile created. Top of the funnel.
2. `source_answered`: "Bizi nereden duydun?" answer. Which channel works.
3. `match_viewed`: match detail opened. Interest.
4. `seat_joined`: participant reserved. The core action.
5. `seat_left`: participant cancelled. Friction or weak matches.
6. `match_created`: a captain published. Supply.
7. `match_filled`: reached its minimum. Liquidity.
8. `checked_in` (location or organizer). Real attendance.
9. `marked_no_show`. Trust failures.
10. `rating_submitted`. Engagement after the match.
11. `match_shared`: share sheet completed. The growth loop.
12. `match_repeated`: organizer reposts. Habit.
13. `crew_saved`. Social stickiness.
14. `push_opened` (reminder). Whether reminders cut no-shows.

## Monday review (under 15 minutes)

```
Week of: ___                City: Malatya / Samsun
Matches played: ___ (last week: ___, target: ___)
Fill rate: ___% (target: ___%)
Activation, first match in 7 days: ___% (target: ___%)
14-day repeat: ___% (target: ___%)
No-shows: ___% (target: under ___%)
Spend: ___ TL; first matches played: ___; cost per first match: ___ TL
Best source ("Bizi nereden duydun?"): ___

What worked: ___
What didn't: ___
One thing to try this week: ___
Each ad / page / captain: kill, keep or scale
```

## Investor-ready metrics

If a raise comes within 6 months (no raise is stated yet), investors in marketplaces ask about:
- **Match (fill) rate and "zeros"**: how often a player looks and finds nothing ([a16z, 13 metrics for marketplace companies](https://a16z.com/13-metrics-for-marketplace-companies/)).
- **Buyer and supplier repeat rates**: players who play again; captains who host again within 30 to 60 days ([Causo guide on seed liquidity](https://hub.causo.ai/guides/marketplace-liquidity-seed)).
- **Density in one city** before expansion, and cost per first match.

Published benchmarks for pickup sports specifically: Not found. Present early numbers as a weekly chart for one city, with the cohort size next to every percentage ("38% of 42 players"), and say plainly which targets are not met yet and what you are changing.
