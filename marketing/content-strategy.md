# Content strategy

Goal: be found when a Turkish player searches for a pitch or a game, and give people a reason to share. Sahada's unfair asset: a catalogue of **4,338 halı sahas in all 81 provinces** with locations, phones and ratings (live database, 21 Oct 2026). Nobody else has this in one place in Turkish.
Constraint: no website yet; everything searchable waits for the final domain. Until then, content lives in the app and on Instagram/TikTok.

## Pillars

| Pillar | Searchable or shareable | Why it's ours |
|---|---|---|
| **1. Şehrin halı sahaları** (pitches by city and district) | Searchable | The catalogue; "malatya halı saha", "atakum halı saha" are the exact searches people make |
| **2. Halı saha fiyatları** (prices by city) | Searchable + shareable | Prices change every September; players and owners argue about them |
| **3. Maç bul / eksik oyuncu** (how to find a game, fill a squad) | Searchable | The product's job, in the searcher's words |
| **4. Sahadan hikayeler** (players, captains, cups) | Shareable | Real people in the city; social proof |
| **5. Halı saha kültürü** (formats, rules, kit, etiquette) | Both | Evergreen answers for beginners and newcomers |

## Priority pieces (when the domain exists)

| # | Title (Turkish) | Type | Keyword / stage | Information gain (what we add) |
|---|---|---|---|---|
| 1 | "Malatya halı sahaları: adres, telefon, puan" (then Samsun, then all cities) | Hub + city pages | "malatya halı saha" / decision | Every listed pitch with map, phone, rating and open Sahada matches; generated from the catalogue (`programmatic-seo.md`) |
| 2 | "Halı saha fiyatları 2026: şehir şehir saatlik ücret" | Stats roundup, kept fresh | "halı saha fiyatları" / consideration | Prices from organizers' matches in the app (median per city), plus sourced news figures |
| 3 | "Halı sahada eksik oyuncu nasıl bulunur?" | How-to | "eksik oyuncu" / awareness | The 5 ways people do it today, with honest pros and cons; Sahada as one of them |
| 4 | "5'e 5, 6'ya 6, 7'ye 7: kaç kişiyle, hangi sahada?" | Guide | "halı saha kaç kişilik" / awareness | Format table: players, pitch size, typical price per player |
| 5 | "Yeni şehre taşındım, futbol oynamak istiyorum" | Use-case | newcomer / awareness | Steps for students and posted civil servants; city WhatsApp channels |
| 6 | "Türkiye'nin halı saha haritası" | Data story (shareable, PR) | "türkiye halı saha sayısı" | City counts from the catalogue (İstanbul 606, İzmir 283, Antalya 215, Ankara 208…), clearly labelled as our catalogue |
| 7 | "Halı sahada fair play: 10 kural" | Listicle | "halı saha kuralları" | Our reliability and fair-play system explained |

Mix: 60% searchable (1–5), 30% shareable (6, player stories), 10% experiments (a price calculator, see `free-tools.md`).

## Cluster map

```
/halisaha (hub: Türkiye'nin halı sahaları)
├── /halisaha/malatya  (city page: every pitch + open matches)
│   └── /saha/<pitch-slug>  (pitch page: map, phone, rating, matches)
├── /halisaha/samsun …
/halisaha-fiyatlari (stats roundup) ─── links to each city page
/rehber/eksik-oyuncu-bulma, /rehber/format, /rehber/yeni-sehir, /rehber/fair-play
```
Every page ends with the app download and, on city pages, "Bu şehirde [N] açık maç".

## Distribution (create once, distribute twice)

City page → Instagram carousel ("Malatya'nın en yüksek puanlı 5 sahası" only with public Google ratings, no business made to look endorsed) → TikTok voice-over → WhatsApp channel → pitch owners get "you're listed" message with their page link (they share it).

## Don't

- No AI-written filler articles; each piece passes the information-gain sentence above.
- Don't publish other businesses' phone numbers in bulk outside their own pitch page; keep the "Saha bilgisi yanlış mı?" link on every page.
