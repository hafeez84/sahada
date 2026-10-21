# Pricing review

`founder/pricing-strategy.md` (20 Oct) is sound and stays the source: free for players forever, Sahada+ for captains (79 TL/month, 790 TL/year) through store billing, a pitch-owner tier (~1,500 TL/month) once a company exists, and the 15 TL seat fee last. This file adds the order, the research to do before charging, and three corrections.

## Sequence

| Stage | Trigger to move on | What's charged |
|---|---|---|
| 0. Launch (now) | A city has 20 matches played a week for 4 weeks | Nothing |
| 1. Sahada+ (store IAP, GVK 20/B) | 40+ active captains in a city; WTP survey done (below) | Captains: 79 TL/month, 790 TL/year |
| 2. Pitch-owner tier | A pitch got 3 played Sahada matches in a month; company registered that week | 1,000 TL/month; founding partners free for 12 months (founder/pitch-partner-plan.md) |
| 3. Seat fee (iyzico) | Company + iyzico; one-city test keeps match confirmation ≥ 60% | 15 TL per seat |

## Value metric check

- Sahada+ per captain (flat): value grows with how often he organizes, so flat is fine at this size; don't meter by matches.
- Pitch tier per pitch: value = filled slots; a flat fee is simpler than a per-booking cut while Sahada doesn't process payments.
- Seat fee per transaction: the right metric for a marketplace, but only once the payment flow exists.

## Willingness-to-pay research (before stage 1)

Add the four Van Westendorp questions to the captain interviews (after the problem questions, never before):
"Hangi fiyatta Sahada+ sana pahalı gelir, düşünmezsin? / Hangi fiyatta pahalı ama düşünürsün? / Hangi fiyatta ucuz, fırsat olur? / Hangi fiyatta o kadar ucuz ki işe yaradığından şüphe edersin?"
With 15+ captain answers, check whether 79 TL sits inside the acceptable range. If most say "fırsat" at 79, start at 99.

## Corrections and gaps

1. **Sahada+ has no feature list yet (BUILD_PLAN 10g).** Price follows packaging: decide the 3-4 captain features first (candidates: auto-repeat weekly match, priority listing in Keşfet, waitlist auto-fill, no-show history of applicants before accepting).
2. **Founding captains:** `offers.md` gives the first 20 captains per city 6 months of Sahada+ free. That's consistent with the grandfathering rule (first 3 months' subscribers keep 79 TL for 12 months) as long as the free months come first and the locked price follows.
3. **Don't start below 79 TL.** A 29-49 TL "launch price" brings captains who leave at the real price and is hard to raise later (the $9 trap).

## When the site exists

Put prices in plain text on `/fiyat` (and in a `pricing.md` at the site root for AI agents, per ai-seo.md) as soon as Sahada+ is live; until then the site says "Ücretsiz".
