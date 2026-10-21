# Free tools for the site (engineering as marketing)

All three ideas are small, ungated web pages that work without an account and end in "Maçını Sahada'da kur". Build them only after the site exists (site-architecture.md); none needs a backend beyond what Supabase already exposes to anon users.

## Scorecard (1-5)

| Factor | Takım kurucu (team splitter) | Saha payı hesapla (cost split) | Halı saha bul (city pitch finder) |
|---|---|---|---|
| Search demand | 3 ("takım kurma", "kura çekme") | 3 ("halı saha kişi başı") | 5 ("malatya halı saha") |
| Audience = users | 5 | 5 | 5 |
| Uniqueness | 3 (generic pickers exist, none football-aware) | 2 | 4 (4,338 pitches with phone, rating, map) |
| Path to product | 4 | 4 | 5 |
| Build feasibility | 5 (client-side JS) | 5 | 4 (programmatic pages, see programmatic-seo.md) |
| Maintenance (inverse) | 5 | 5 | 3 (data freshness) |
| Links | 3 | 2 | 4 |
| Share-worthiness | 5 (sent to the WhatsApp group every week) | 3 | 3 |
| **Total** | **33** | **29** | **33** |

## Build order

1. **Halı saha bul** = the programmatic SEO city/pitch pages already planned; the "tool" is the city map + list. Biggest search demand.
2. **Takım kurucu** (`/takim-kur`): paste or type 10-14 names, optionally mark kaleci and a 1-3 level, get two balanced teams (Koyu / Açık, like the lobby). One "Paylaş" button produces a WhatsApp text: "Koyu: … / Açık: … · Takımları Sahada ile kurduk: <link>". Weekly reuse by captains = the share loop. ~1 day of work, no data stored (KVKK-simple).
3. **Saha payı hesapla** (`/saha-payi`): pitch price + players + who already paid → per-person share, rounded to 5 TL, WhatsApp text. Fold it into Takım kurucu as a second tab rather than a separate page if time is short.

## Rules

- No sign-up, no e-mail capture (we don't collect e-mail; see emails.md). The conversion is the store button.
- Nothing typed is sent to a server; say so under the tool ("Girdiğin isimler cihazında kalır").
- Measure: tool used → share tapped → store button tapped (analytics.md events, site side).
