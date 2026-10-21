# Attribution: which effort brought players who play

Budget: small, short cycle, several channels → the skill's rule applies: **good links + self-reported + one source of truth beats any model.**

## Source of truth

**The Sahada database.** A conversion = a new player who checks in at a first match (not an install, not a sign-up). Counted once, per city, per week. Ad dashboards and store consoles explain where players came from; they don't decide how many.

## Inputs and how each one lies

| Source | Tells you | Biased toward |
|---|---|---|
| "Bizi nereden duydun?" (in app, after sign-up) | The remembered channel, including WhatsApp and friends | The memorable touch (a Reel over a poster) |
| `ref` on match/invite links (to build) | Exactly which player's link brought whom | Only link-based joins |
| Play Console campaign installs (UTM referrer) | Installs per campaign link | Installs, not players |
| App Store Connect campaign links | Same for iOS (opt-in users only) | Under-counts |
| Meta Ads Manager | Clicks, landing on store | Over-claims; can't see installs without an SDK |
| QR scans (per pitch poster link) | Interest at that pitch | Scans ≠ players |

## Pick-list for "Bizi nereden duydun?" (one tap, plus "Diğer")

Instagram reklamı · Bir Instagram sayfası · TikTok · Arkadaşım / maç linki · Halı sahadaki afiş · WhatsApp grubu · App Store / Google Play araması · Haber · Diğer (yaz)

## Weekly readout (Monday)

| Channel | Spend (TL) | Store-reported installs | Self-reported new players | First matches (DB) | TL per first match |
|---|---|---|---|---|---|
| Instagram ads | | | | | |
| Page package | | | | | |
| Posters / QR | | | | | |
| Captains' links (`ref`) | 0 | | | | 0 |
| Store search | 0 | | | | 0 |

Rules: never add platform numbers together; read trends, not exact matches; when a page and the ads both claim a player, the self-reported answer decides.

## Blind spots

- **WhatsApp (dark social):** invisible to tracking; only the survey and the `ref` links see it. Expect it to be the biggest real channel.
- **Store search after seeing an ad or a poster:** shows as "App Store araması". If store search jumps the week ads start, the ads are working.
- **Branded search** ("Sahada uygulama"): someone told them; don't credit the store.

## Incrementality test (cheap, week 3 to 4)

Run Instagram ads in one city and not the other for one week with everything else equal; compare first matches per 1,000 residents against the previous week. Not a perfect experiment (two different cities), but enough to see whether ads add players or just reach those who'd have come anyway.
