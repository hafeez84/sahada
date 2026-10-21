# Conversion review: landing page and store page

Conversion chain: ad / link / search → landing or store page → install → sign-in → first match. Reviewed: `founder/landing-page.md` (copy, not built yet) and `store/listing-tr.md` + the 8 screenshots.

## Landing page

**What works:** the headline names the outcome and the city ("Malatya'da bu akşam maç var. Yerini ayır, sahaya çık."); the problem section uses the captain's own words; the FAQ handles the four real objections (safety, level, price, empty city).

### Quick wins

1. **Make the hero promise true, live.** "Bu akşam maç var" only if today's open-match count is ≥ 1; otherwise switch to "Malatya'da bu hafta [N] maç". A false promise in the first line costs more than a weaker headline.
2. **One CTA pair, nothing else above the fold:** Google Play first (77% Android), App Store second; on a phone show only the visitor's store (detect the OS).
3. **Proof line under the buttons with live numbers:** "[N] açık maç · [M] oyuncu bu ay sahadaydı" once M is real; until then the pitch count only ("Malatya'daki 37 halı saha haritada").
4. **Ad landing pages without navigation:** `/malatya` for ads, the same page with the header removed.

### High impact

- **Message match per ad angle:** `/malatya/yeni` (newcomer: "Şehirde yeni misin?" hero, newcomer FAQ first) and `/malatya/kaptan` (captain: "Eksik var mı? Maçını koy, boş yerler dolsun"). Each ad links to its own page.
- **Show the product working above the fold:** the Reel 4 app segment as a muted autoplay loop inside the phone frame (5 s: map → lobby → "Kadrodasın!").
- **Match link fallback page** (`/m/<code>`): "Mert seni Perşembe 21:00 maçına çağırdı · 2 yer kaldı" + store button. This page converts best of all because the invite is personal.

### Headline alternatives

| Version | Why |
|---|---|
| "Malatya'da bu akşam maç var. Yerini ayır, sahaya çık." | Current: outcome + urgency (needs the live check) |
| "Eksik var mı? Malatya'nın halı saha maçları tek yerde." | Captain-first; the most common search intent |
| "Yeni şehir, yeni takım. Malatya'da bu hafta [N] maç." | Newcomer-first; matches Reel 4 |

## Store page (both stores)

- **First screenshot carries the decision:** it says "Yakınındaki halı saha maçlarını bul" with Keşfet; good. Test 4 in `ab-testing.md` tries the city-named version.
- **Ratings at launch:** none. Ask early players (system prompt after a rated match) so the page reaches 10+ ratings in the first 2 weeks; reply to every review.
- **Promotional text (iOS)** is the free, no-review slot: change it per launch week ("Malatya'da bu hafta 12 maç · Cumartesi Sahada Kupası").
- **Preview video** (iOS) built; on Play, the YouTube promo (Reel 4) autoplays muted: its first 3 s must work without sound (captions are there).

## After install (the other half of conversion)

The biggest drop is between install and first match, not on these pages: see `onboarding.md` (browse before sign-in, empty-city handling) and `signup.md`.
