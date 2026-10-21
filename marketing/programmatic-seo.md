# Programmatic SEO: city and pitch pages

Playbook: **Locations + Directory** ("[city/district] halı saha"), from the pitch catalogue, layered with product-derived data (open matches, Sahada ratings, median match prices) that no directory has.
Waits for: the final domain. Build after the first city's launch, not before.

## Opportunity

- Pattern: "[il] halı saha", "[ilçe] halı saha", "[il] halı saha fiyatları", "[saha adı]". Variables: 81 provinces, ~970 districts, 4,338 pitches.
- Search volume: unknown without a paid tool (validate with Google Search Console after launch and Google Keyword Planner). Current results are directories (sahanerede, halisaha listing sites) and Google Maps.
- Our edge over existing directories: live open matches per city, a "join this match" path, Sahada players' ratings, median price per player from real matches.

## Pages and indexation

| Page | Count | Index? | Unique content |
|---|---|---|---|
| `/halisaha` hub | 1 | Yes | Türkiye map, city counts, link to every city |
| `/halisaha/<il>` | 81 | Yes | Pitch list + map, open matches now, median price per player (when ≥ 5 matches), districts list |
| `/halisaha/<il>/<ilce>` | only districts with ≥ 5 pitches | Yes | Same, district scope |
| `/saha/<slug>` | 4,338 | **Only when the page has Sahada data** (a Sahada rating, photos, or matches played); otherwise `noindex` | Our rating, facilities, matches here, "Bu sahada maç kur" |
| `/halisaha-fiyatlari` | 1 | Yes | Stats roundup by city (see `content-strategy.md`) |

Starting with ~100 indexed pages (hub, cities, big districts) and growing pitch pages as real data arrives avoids thin-content and doorway problems.

## Data and its limits

- Source: Supabase `pitches` (Overture, OSM, owner and user additions, and a Google Maps crawl; `0057`).
- **Don't copy Google's ratings or reviews onto public web pages.** Google Maps Platform terms restrict displaying its content outside Google Maps; in the app it's shown as Google's rating, but on the web link to Google Maps ("Google'da gör") instead and show Sahada's own ratings. Same for phone numbers from Google: show them on pitch pages only if the source allows, else "Ara" via the app.
- Owners can claim and edit (already built); every page has "Saha bilgisi yanlış mı?".
- Refresh: nightly static rebuild (ISR) from Supabase; a pitch marked closed returns 410.

## Template: city page

- **Title (≤ 60):** "Malatya Halı Sahaları ve Bu Akşamki Maçlar | Sahada"
- **Meta (150–160):** "Malatya'daki [N] halı saha haritada: adres, telefon, oyuncu puanları. Bu akşam [M] açık maç var; uygulamadan iki dokunuşla katıl."
- **H1:** "Malatya halı sahaları"
- Intro (conditional, not just the name swapped): number of pitches, how many indoor, districts with the most, median price per player (only if known), open matches this week.
- Map (static tiles), list sorted by Sahada rating, then distance from the centre.
- "Bu akşam Malatya'da açık maçlar" (live), with app deep links.
- FAQ (3 to 4 real questions: "Malatya'da halı saha saatlik kaç para?", "Kapalı halı saha var mı?").
- Breadcrumbs: Ana sayfa › Halı sahalar › Malatya.
- Schema: `ItemList` of `SportsActivityLocation` and `BreadcrumbList` (see `schema.md`; FAQ markup no longer produces Google rich results since May 2026).

## Stack (recommended)

A small Next.js site on Vercel (the plan's domain), server-rendered pages reading a public, read-only Supabase RPC (`public_city_pitches(city)`), ISR every 24 h, sitemap split by type (cities, districts, pitches). Same domain hosts the KVKK texts, support, `/basin` and universal links for match sharing.

## Pre-launch checks

Unique titles and metas, no city page with fewer than 3 pitches indexed, every page linked from the hub, sitemaps submitted in Search Console, Core Web Vitals green on mobile, `noindex` on empty pitch pages.
