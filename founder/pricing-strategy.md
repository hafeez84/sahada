<!-- /founder:pricing-strategy · 2026-10-20 · input: Sahada: free at launch. Later options from the founder: 15 TL per-seat service fee, Sahada+ monthly subscription (GVK 20/B exemption question), paid auto-booking, paid match creation for pitch owners. -->
# Sahada pricing strategy

Assumption: 1 USD = 42 TL for dollar costs (estimate; check the rate on the day you decide).
Assumption: no company yet, so any revenue before one exists must fit the GVK 20/B rules below.

## The constraint that decides the order

GVK 20/B covers a mobile app developer's income **only when it comes through app store platforms**, paid into a dedicated bank account; the bank withholds 15% as the final tax up to 5,300,000 TL in 2026 ([Fatih Aras](https://www.fatiharas.com/gvk-mukerrer-madde-20-b-sosyal-icerik-ureticiligi-istisnasi/), [Muhasebe TR](https://www.muhasebetr.com/yazarlarimiz/gonulkaplan/001)).

So:
- **Sahada+ through Apple and Google in-app purchase can start without a company.**
- **The 15 TL seat fee can't.** A football seat is a real-world service, so it is charged outside the stores (iyzico), and that needs the company.
- Your 10d order (seat fee first) is wrong for now. Subscription first, because it is legal earlier and doesn't tax the first match.

## Model analysis

| Model | Fit | Pros | Cons |
|---|---|---|---|
| Flat subscription (Sahada+) | 4 | Store billing, possible under 20/B; recurring | Only the keenest 2 to 5% pay; needs features worth paying for |
| Usage-based (fee per seat) | 4 | Scales with matches; players already expect to pay per game | Needs a company and iyzico; any fee at launch hurts density |
| Per-seat (team plans) | 1 | n/a | Players aren't companies |
| Freemium | 5 | Free core keeps the marketplace full; paid extras for captains and owners | Most users never pay |
| Credits | 2 | Prepaid seats could cut no-shows | Complex; refunds and consumer law |
| One-time purchase | 1 | n/a | No recurring value |

**Recommendation: freemium.** Joining and creating matches stay free forever, because density is the product. Money comes from Sahada+ (captains) and later from pitch owners and a per-seat fee.

## Tiers

| | **Oyuncu** (free) | **Sahada+** (captains, keen players) | **Saha** (pitch owners) |
|---|---|---|---|
| Monthly | 0 TL | 79 TL | 1,000 TL (founder, 21 Oct; was 1,500) |
| Annual | 0 TL | 790 TL (2 months free, 17% off) | 15,000 TL (17% off) |
| Billing | n/a | App Store / Google Play (20/B eligible) | Invoice through the company, sales-led |
| Features | Find and join any match; create up to 2 open matches at a time; check-in; card and ratings; crews; share | Unlimited open matches; "repeat weekly" that reposts automatically; auto-invite your crew 24 h before; see every player's show-up rate before they join; card styles and a profile badge; priority on the waitlist when a full match frees a seat | Verified badge and top placement on the map; owner-hosted matches that fill empty slots; dashboard of matches and players at the pitch; up to 5 fields; auto-booking requests from Sahada matches |
| Upgrade trigger | Running a weekly game (hits the 2-match cap or wants the weekly repeat) | n/a | Sahada sends them 4+ matches a month |

Paid auto-booking and owner match creation fold into the Saha tier rather than being separate prices, because owners decide once a month, not per match.

## Competitive context

| Competitor | Price (checked 2026-10-20) | Where Sahada sits |
|---|---|---|
| WhatsApp groups | Free | Free tier matches it; Sahada+ sells what WhatsApp can't (reliability, repeat) |
| Altıpas ([site](https://www.altipas.app/)) | App free; "Altıpas Maçları" charge each player a participation fee, amount Not found | Below: Sahada seats stay free at launch, the clearest contrast |
| SahaGO, Maçla | Not found | Unknown |
| Halı saha pitch hour | 2,800 to 3,500 TL an hour nationally after Sept 2025 ([Yeniçağ](https://www.yenicaggazetesi.com/erkeklere-kotu-haber-hali-sahaya-zam-geldi-1079659h.htm)); 1,500 to 3,000 TL in Samsun ([Haber Gazetesi](https://www.habergazetesi.com.tr/samsunda-hali-saha-kiralama-fiyatlari-kac-para)) | A 15 TL seat fee is about 5 to 8% of a 200 to 300 TL per-player share: tolerable later, not at launch |

## Unit economics

Costs per month (estimates unless linked):

| Cost | Arithmetic | Per month |
|---|---|---|
| Supabase Pro | $25 ([Jetadmin](https://www.jetadmin.io/blog/supabase-pricing-2026-guide-to-plans-limits-and-real-world-costs/)) × 42 | 1,050 TL |
| SMS codes (Twilio Verify) | Estimate: about 5 TL per sign-in code × 500 new players | 2,500 TL |
| Apple Developer | $99 a year ÷ 12 × 42 | about 350 TL |
| Support | Founder's time | 0 TL cash |
| **Total at 1,000 active players** | | **about 3,900 TL, or 3.9 TL per player** |

Gross margin:
- Sahada+ at 79 TL: stores keep 15% under their small-business programmes (estimate, check enrolment), the bank withholds 15% of the payout. Net about 57 TL. Cost to serve about 4 TL. Margin about 93%.
- Saha at 1,000 TL: minus the 20% VAT handled through the company, cost to serve is negligible. Margin above 95%.

Break-even on 3,900 TL of monthly costs: **69 Sahada+ subscribers**, or **4 pitch owners** at 1,000 TL + VAT (3,900 / 1,000; VAT on top, founder 21 Oct).
Target blended ARPU across all active players: 4 TL a month (for example 3% on Sahada+ plus 1 owner per 300 players).

## Pricing psychology

- **Anchor:** show Sahada+ next to what one no-show costs a captain: "Bir kişi gelmezse 250 TL senden çıkar. Sahada+ ayda 79 TL."
- **Decoy:** offer the monthly plan at 79 TL beside annual at 790 TL ("ayda 66 TL"), so annual looks obvious.
- **Annual framing:** "2 ay bedava", not "17% indirim"; Turkish players think in months and matches.

## Launch vs scale

- **First 90 days: everything free.** Density first; the plan's kill/continue targets (60/40/10) are the only goal.
- **Turn on Sahada+** when a city has 20 matches a week for 4 straight weeks. Every captain who hosted 4+ matches during the pilot gets 6 months of Sahada+ free ("Kurucu Kaptan").
- **Grandfathering:** anyone who subscribes in the first 3 months keeps 79 TL for 12 months, because early captains are the supply.
- **Raise prices** with inflation every 6 months (Turkish consumer prices move fast); announce 30 days ahead in the app. Raise faster only if conversion to Sahada+ stays above 4% after a price rise test in one city.
- **The 15 TL seat fee** waits for the company and iyzico, and for proof that fees don't drop the match confirmation rate below 60%: test it in one city first.
