# Sahada marketing: plan summary and index (21 Oct 2026)

The full launch plan is the Claude Doc "Sahada Launch Marketing Plan" (the 10c tab has research and page lists). This folder holds one file per marketing skill, run against the repo on 20-21 Oct; this README is the short version. Context for every file: `.agents/product-marketing.md`. Founder-level strategy: `founder/`.

## 1. Executive summary

- **Bet 1: density before reach.** A city only gets ad money once it shows 3 open matches every weeknight. The first 4 weeks per city go to signing up 20 captains and 3 partner pitches in person.
- **Bet 2: reliability as the position.** "Gelen belli, gelmeyen belli": location check-in, show-up rate, organizer removal. No rival shows this (competitor-matrix.md, 20 Oct).
- **Bet 3: the share link as the growth loop.** Captains already live in WhatsApp groups; every match link with "N yer kaldı" brings the group in.
- **90-day outcome:** Malatya at 20 matches played a week, 40% of new players playing again within 14 days, under 10% no-shows.

## 2. Blockers before any launch spend (owner: founder)

1. **Domain.** Share links still point to sahada.app, which belongs to another company. This also blocks store support/privacy links, the site, e-mail and directory listings.
2. **Android Google Maps key.** Without it, Android users (most of Türkiye) see no map at all.
3. Apple Developer enrollment, Play Console, Firebase (push), Supabase Pro.
4. **Samsun pitches:** 85 in the catalog, 0 verified (prospecting.md). Verify the busiest 10 before Samsun ads.

## 3. AARRR

| Stage | Moves (file) | Leading indicator |
|---|---|---|
| Acquisition | Captain and pitch visits (sales-enablement, prospecting); pitch stickers (marketing-ideas); student/city pages after density (influencer-marketing); Instagram ads 10 km around the city with Reel 4 (ads, ad-creative); store listing done (store/aso-audit) | Captains Active per city; cost per Activated player |
| Activation | Browse before sign-in, card at sign-up, first match within 7 days (onboarding, signup); second notification ask after first join (popups) | 7-day first check-in ≥ 25% |
| Retention | Weekly habit: Monday digest, card moved push, "Haftaya aynı saat?" (churn-prevention, marketing-psychology) | 14-day return ≥ 40% |
| Referral | Invite link with seats left (copywriting, referrals); crews; Kupa (events) | Matches with a shared link ≥ 1 in 3 |
| Revenue | Free at launch; Sahada+ via store billing, then the owner tier, then the seat fee (pricing, paywalls) | Not before 20 matches/week |

## 4. Budget: 10,000 TL (decision of 20 Oct)

| Line | TL | When |
|---|---|---|
| Print: pitch stickers + leave-behinds | 1,000 | Weeks 1-2 |
| Founder's Thursday game: empty seats | 1,600 (4 weeks × 400) | Weeks 1-4 |
| Sahada Kupası prizes (with a sports shop) | 1,400 | Week 5-6 |
| Instagram ads (Malatya first) | 3,000 | From the week density holds |
| Student/city page posts | 3,000 | Month 2 |
| **Total** | **10,000** | |

Two cities: run the field work in both, but put ad money into Malatya first and move it to Samsun only when Samsun passes the same density line. This keeps the 20 Oct decision (both cities) while following the founder files (density first).

## 5. 90 days

| Weeks | Focus | Done when |
|---|---|---|
| 1-2 Unblock | Domain, Maps key, store accounts; ship the app | Both stores live, links on the domain |
| 3-4 Foundation | 20 captains + 3 pitches in Malatya; verify Samsun pitches; "Bizi nereden duydun?" built | 3 open matches every weeknight in Malatya |
| 5-8 Velocity | Malatya ads + pages; first Kupa; Samsun captains | 20 matches/week Malatya |
| 9-12 Compound | Weekly loops A-B running; site + city pages; Samsun ads if density | 40% 14-day return |

## 6. Open decisions (founder)

1. One city first vs. both (above is the middle path; confirm).
2. Domain name.
3. Sahada+ features (BUILD_PLAN 10g) before any pricing work.
4. When to switch off the Keşfet leaderboard (at launch, per the todo).

Council review (marketing-council.md): the plan holds. Adjustments: the same distinctive assets everywhere from day 1; reliability leads with captains and "Bu akşam maç var" leads with newcomers; release the ad budget if density holds but sign-ups stay flat for 6 weeks.

## 7. Index (one file per skill)

| Area | Files |
|---|---|
| Strategy and research | marketing-plan = this file, marketing-council (stress test: plan holds, 3 adjustments), marketing-ideas, marketing-psychology, customer-research, competitors, competitor-profiles/altipas, offers, pricing |
| Acquisition | ads, ad-creative, social, video, image, influencer-marketing, community-marketing, co-marketing, cold-email, prospecting, sales-enablement, public-relations, events, launch, directory-submissions |
| Site and search (after the domain) | site-architecture, seo-audit, programmatic-seo, schema, ai-seo, content-strategy, free-tools, lead-magnets |
| Conversion | copywriting, copy-editing, cro, signup, onboarding, popups, paywalls, ab-testing |
| Retention and loops | churn-prevention, referrals, marketing-loops, emails, sms |
| Measurement and ops | analytics, attribution, revops |
| Store | `store/aso-audit.md`, `store/listing-tr.md` |

`prospects/` is git-ignored (business phone numbers).
