# RevOps, solo-founder size

No CRM. Two git-ignored CSVs in `marketing/prospects/` for the supply side (pitches.csv exists; captains.csv when visits start) and Supabase as the source of truth for players. Definitions first, automation never until there are more than ~100 rows to move.

## Supply pipeline (captains)

| Stage | Entry | Exit | SLA |
|---|---|---|---|
| Met | Spoke at a pitch or by DM | Says yes to adding his weekly game | Follow up within 24 h |
| Onboarded | His match is in the app | 1st match played with a stranger in it | Check on match day |
| Active | 2+ matches played in 4 weeks | Misses 2 weeks | Weekly loop A flags it |
| Founding | Among the first 20 per city and Active | — | Badge + Sahada+ promise (offers.md) |
| Lost | No match for 4 weeks after Onboarded | Reason logged | One check-in message, then stop |

## Supply pipeline (pitch owners)

Prospect (in pitches.csv) → Visited → Verified (phone/price updated, status approved) → Partner (sticker + Kupa or Story reposts) → Paying (later, owner tier). Columns to add to pitches.csv when visits start: `stage, last_contact, next_step, reason`.

## Player lifecycle (computed in SQL, never typed by hand)

| Stage | Definition (from match_participants / profiles) |
|---|---|
| Signed up | Profile created |
| Activated | First match checked in (the conversion action) within 7 days |
| Retained | Second match within 14 days of the first |
| Regular | 3+ matches in the last 30 days |
| Lapsed | Regular before, no match in 30 days → churn-prevention.md |
| Captain | Created 1+ match that reached its minimum |

The queries live with the weekly city health loop (marketing-loops.md A, metrics in analytics.md). Test numbers 905550000101..105 and the founder's account are excluded everywhere.

## Handoffs that leak (and the fix)

- Ad install → first match: the empty-Keşfet risk; no ads until 3 open matches a weeknight.
- Captain says yes → match actually posted: post it together on the spot (sales-enablement.md).
- Pitch verified → anyone books it: list the newly verified pitch in that week's Story.

## Metrics (weekly, per city)

Captains Active, Partner pitches, matches played, Activated rate (7-day), Retained rate (14-day), no-show rate, cost per Activated player while ads run (ad spend ÷ Activated from "Bizi nereden duydun? = Reklam" + attribution.md caveats).
